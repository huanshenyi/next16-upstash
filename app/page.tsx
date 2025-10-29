"use client";

import { useActionState } from "react";
import { triggerWorkflow, type WorkflowState } from "./actions";

const initialState: WorkflowState = {};

export default function Home() {
  const [state, formAction, isPending] = useActionState(
    triggerWorkflow,
    initialState
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-col items-center gap-8 p-8">
        <h1 className="text-4xl font-bold text-black dark:text-zinc-50">
          Upstash Workflow Demo
        </h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-400">
          Click the button below to trigger a workflow using Upstash.
        </p>
        <form action={formAction}>
          <button
            type="submit"
            disabled={isPending}
            className="px-8 py-3 rounded-lg bg-black text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isPending ? "Loading..." : "Trigger Workflow"}
          </button>
        </form>
        {state.success && state.workflowRunId && (
          <p className="text-sm text-green-600 dark:text-green-400 max-w-md text-center">
            Workflow triggered! Run ID: {state.workflowRunId}
          </p>
        )}
        {state.error && (
          <p className="text-sm text-red-600 dark:text-red-400 max-w-md text-center">
            Error: {state.error}
          </p>
        )}
      </main>
    </div>
  );
}
