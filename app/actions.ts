'use server'

import { Client } from "@upstash/workflow";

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