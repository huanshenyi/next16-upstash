// Workflow request payload
export interface ImageWorkflowPayload {
  scene: string;
  numberOfImages?: number;
}

// Workflow step states
export type StepState =
  | "STEP_PENDING"
  | "STEP_PROGRESS"
  | "STEP_SUCCESS"
  | "STEP_RETRY"
  | "STEP_FAILED";

// Workflow run states
export type WorkflowRunState =
  | "RUN_STARTED"
  | "RUN_SUCCESS"
  | "RUN_FAILED"
  | "RUN_CANCELED";

// Individual step information
export interface WorkflowStep {
  stepName: string;
  state: StepState;
  out?: string; // Output from the step
  messageId?: string;
}

// Workflow status response
export interface WorkflowStatus {
  workflowRunId: string;
  workflowUrl: string;
  workflowState: WorkflowRunState;
  workflowRunCreatedAt: number;
  workflowRunCompletedAt?: number;
  steps: WorkflowStep[];
  progress: {
    completed: number;
    total: number;
    percentage: number;
  };
  result?: ImageGenerationResult;
  partialImages: GeneratedImage[]; // Images completed so far
  isComplete: boolean; // Whether workflow has finished (success/failed/canceled)
}

// Generated image result
export interface GeneratedImage {
  prompt: string;
  imageBase64: string;
  index: number;
}

// Final workflow result
export interface ImageGenerationResult {
  scene: string;
  images: GeneratedImage[];
  generatedAt: number;
}

// Trigger workflow response
export interface TriggerWorkflowResponse {
  workflowRunId: string;
  success: boolean;
  error?: string;
}
