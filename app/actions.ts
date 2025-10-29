'use server'

import { Client } from "@upstash/workflow";
import type {
    TriggerWorkflowResponse,
    WorkflowStatus,
    GeneratedImage,
    ImageGenerationResult,
    WorkflowStep,
    StepState,
    WorkflowRunState
} from "@/types/workflow";

export type WorkflowState = {
    workflowRunId?: string;
    error?: string;
    success?: boolean;
};

const BASE_URL = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : `http://localhost:3000`

export async function triggerWorkflow(
    prevState: WorkflowState,
    formData: FormData
): Promise<WorkflowState> {
    const token = process.env.QSTASH_TOKEN;

    if (!token) {
        return {
            error: "QSTASH_TOKEN environment variable is not set",
            success: false,
        };
    }

    try {
        const client = new Client({ token });

        const { workflowRunId } = await client.trigger({
            url: `${BASE_URL}/api/workflow`,
            retries: 3, //リトライの回数
        });

        return {
            workflowRunId,
            success: true,
        };
    } catch (error) {
        return {
            error: error instanceof Error ? error.message : "Unknown error",
            success: false,
        };
    }
}

/**
 * Triggers the image generation workflow
 */
export async function triggerImageWorkflow(
    scene: string,
    numberOfImages: number = 3
): Promise<TriggerWorkflowResponse> {
    const token = process.env.QSTASH_TOKEN;

    if (!token) {
        return {
            workflowRunId: "",
            success: false,
            error: "QSTASH_TOKEN environment variable is not set",
        };
    }

    try {
        const client = new Client({ token });

        const { workflowRunId } = await client.trigger({
            url: `${BASE_URL}/api/generateImage`,
            body: {
                scene,
                numberOfImages,
            },
        });

        return {
            workflowRunId,
            success: true,
        };
    } catch (error) {
        return {
            workflowRunId: "",
            success: false,
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}

/**
 * Gets the status of a workflow run, including partial results
 */
export async function getWorkflowStatus(
    workflowRunId: string
): Promise<WorkflowStatus | null> {
    const token = process.env.QSTASH_TOKEN;

    if (!token) {
        console.error("QSTASH_TOKEN not set");
        return null;
    }

    try {
        const client = new Client({ token });
        const { runs } = await client.logs({
            workflowRunId,
            count: 1,
        });

        if (!runs || runs.length === 0) {
            return null;
        }

        const run = runs[0];

        // Parse steps from the workflow run
        const steps: WorkflowStep[] = [];
        const partialImages: GeneratedImage[] = [];
        let completedSteps = 0;

        // Process step groups (both sequential and parallel)
        if (run.steps) {
            for (const stepGroup of run.steps) {
                if (stepGroup.type === "sequential" && stepGroup.steps) {
                    for (const step of stepGroup.steps) {
                        const stepInfo: WorkflowStep = {
                            stepName: step.stepName || "unknown",
                            state: (step.state as StepState) || "STEP_PENDING",
                            out: step.out as string | undefined,
                            messageId: step.messageId as string | undefined,
                        };
                        steps.push(stepInfo);

                        if (step.state === "STEP_SUCCESS") {
                            completedSteps++;

                            // Extract image data from completed image generation steps
                            if (
                                step.stepName?.startsWith("generate-image-") &&
                                step.out
                            ) {
                                try {
                                    const imageData = JSON.parse(
                                        step.out as string
                                    ) as GeneratedImage;
                                    partialImages.push(imageData);
                                } catch (e) {
                                    console.error("Failed to parse image data:", e);
                                }
                            }
                        }
                    }
                } else if (stepGroup.type === "parallel" && stepGroup.steps) {
                    for (const step of stepGroup.steps) {
                        const stepInfo: WorkflowStep = {
                            stepName: step.stepName || "unknown",
                            state: (step.state as StepState) || "STEP_PENDING",
                            out: step.out as string | undefined,
                            messageId: step.messageId as string | undefined,
                        };
                        steps.push(stepInfo);

                        if (step.state === "STEP_SUCCESS") {
                            completedSteps++;

                            // Extract image data from completed image generation steps
                            if (
                                step.stepName?.startsWith("generate-image-") &&
                                step.out
                            ) {
                                try {
                                    const imageData = JSON.parse(
                                        step.out as string
                                    ) as GeneratedImage;
                                    partialImages.push(imageData);
                                } catch (e) {
                                    console.error("Failed to parse image data:", e);
                                }
                            }
                        }
                    }
                }
            }
        }

        // Sort partial images by index
        partialImages.sort((a, b) => a.index - b.index);

        // Calculate progress
        const totalSteps = steps.length || 1;
        const percentage = Math.round((completedSteps / totalSteps) * 100);

        // Check if workflow is complete
        const isComplete =
            run.workflowState === "RUN_SUCCESS" ||
            run.workflowState === "RUN_FAILED" ||
            run.workflowState === "RUN_CANCELED";

        return {
            workflowRunId: run.workflowRunId,
            workflowUrl: run.workflowUrl,
            workflowState: run.workflowState,
            workflowRunCreatedAt: run.workflowRunCreatedAt,
            workflowRunCompletedAt: run.workflowRunCompletedAt,
            steps,
            progress: {
                completed: completedSteps,
                total: totalSteps,
                percentage,
            },
            result: run.workflowRunResponse as ImageGenerationResult | undefined,
            partialImages,
            isComplete,
        };
    } catch (error) {
        console.error("Failed to fetch workflow status:", error);
        return null;
    }
}