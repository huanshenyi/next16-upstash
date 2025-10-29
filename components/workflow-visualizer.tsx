'use client';

import { useMemo } from 'react';
import {
  ReactFlow,
  Node,
  Edge,
  Background,
  Controls,
  MiniMap,
  ConnectionLineType,
  MarkerType,
  Handle,
  Position,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { WorkflowStatus, StepState } from '@/types/workflow';

// Custom Node Component
function WorkflowNode({ data }: { data: any }) {
  const stateColors = {
    STEP_PENDING: 'border-gray-300 bg-gray-50',
    STEP_PROGRESS: 'border-blue-500 bg-blue-50 animate-pulse',
    STEP_SUCCESS: 'border-green-500 bg-green-50',
    STEP_RETRY: 'border-yellow-500 bg-yellow-50',
    STEP_FAILED: 'border-red-500 bg-red-50',
  };

  const stateIcons = {
    STEP_PENDING: '⏳',
    STEP_PROGRESS: '🔄',
    STEP_SUCCESS: '✅',
    STEP_RETRY: '🔁',
    STEP_FAILED: '❌',
  };

  const colorClass = stateColors[data.state as StepState] || stateColors.STEP_PENDING;
  const icon = stateIcons[data.state as StepState] || '⏳';

  // Handle colors based on state
  const handleColor = data.state === 'STEP_SUCCESS' ? '#10b981' :
                      data.state === 'STEP_PROGRESS' ? '#3b82f6' :
                      data.state === 'STEP_FAILED' ? '#ef4444' : '#9ca3af';

  return (
    <div className={`border-2 rounded-lg p-4 min-w-[250px] ${colorClass} transition-all duration-300 relative`}>
      {/* Input Handle (Target) */}
      {data.hasTarget && (
        <Handle
          type="target"
          position={Position.Left}
          style={{
            width: '12px',
            height: '12px',
            background: handleColor,
            border: '2px solid white',
            boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
          }}
        />
      )}

      {/* Header */}
      <div className="flex items-center gap-2 mb-2">
        <span className="text-2xl">{icon}</span>
        <div className="flex-1">
          <h3 className="font-semibold text-sm">{data.label}</h3>
          {data.description && (
            <p className="text-xs text-muted-foreground">{data.description}</p>
          )}
        </div>
      </div>

      {/* Content */}
      {data.content && (
        <div className="mt-2 mb-2 p-2 bg-white/50 rounded text-xs">
          {data.imageBase64 ? (
            <img
              src={`data:image/png;base64,${data.imageBase64}`}
              alt="Generated"
              className="w-full h-auto rounded"
            />
          ) : (
            <p className="text-gray-700">{data.content}</p>
          )}
        </div>
      )}

      {/* Footer */}
      {data.footer && (
        <div className="mt-2 pt-2 border-t border-gray-200">
          <p className="text-xs text-muted-foreground">{data.footer}</p>
        </div>
      )}

      {/* Output Handle (Source) */}
      {data.hasSource && (
        <Handle
          type="source"
          position={Position.Right}
          style={{
            width: '12px',
            height: '12px',
            background: handleColor,
            border: '2px solid white',
            boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
          }}
        />
      )}
    </div>
  );
}

const nodeTypes = {
  workflow: WorkflowNode,
};

interface WorkflowVisualizerProps {
  status: WorkflowStatus | null;
  scene: string;
  numberOfImages: number;
}

export function WorkflowVisualizer({ status, scene, numberOfImages }: WorkflowVisualizerProps) {
  // Generate nodes from workflow status
  const nodes = useMemo<Node[]>(() => {
    if (!status) {
      return [];
    }

    const generatedNodes: Node[] = [];

    // Start Node
    generatedNodes.push({
      id: 'start',
      type: 'workflow',
      position: { x: 0, y: 200 },
      data: {
        label: 'Workflow Start',
        description: 'User input received',
        state: 'STEP_SUCCESS',
        content: `Scene: "${scene}"\nImages to generate: ${numberOfImages}`,
        footer: `Started at ${new Date(status.workflowRunCreatedAt).toLocaleTimeString()}`,
        hasTarget: false,
        hasSource: true,
      },
    });

    // Prompts Node
    const promptStep = status.steps.find(s => s.stepName === 'generate-prompts');
    generatedNodes.push({
      id: 'prompts',
      type: 'workflow',
      position: { x: 400, y: 200 },
      data: {
        label: 'Generate Prompts',
        description: 'Claude AI prompt generation',
        state: promptStep?.state || 'STEP_PENDING',
        content: promptStep?.state === 'STEP_SUCCESS'
          ? `Generated ${numberOfImages} unique prompts`
          : 'Generating prompt variations...',
        footer: 'Model: Claude Sonnet 4.5',
        hasTarget: true,
        hasSource: true,
      },
    });

    // Image Generation Nodes (parallel)
    for (let i = 1; i <= numberOfImages; i++) {
      const imageStep = status.steps.find(s => s.stepName === `generate-image-${i}`);
      const partialImage = status.partialImages.find(img => img.index === i);

      // Calculate vertical position for parallel nodes
      const yOffset = (i - 1 - (numberOfImages - 1) / 2) * 220;

      generatedNodes.push({
        id: `image-${i}`,
        type: 'workflow',
        position: { x: 900, y: 200 + yOffset },
        data: {
          label: `Image ${i}`,
          description: `Nova Canvas generation`,
          state: imageStep?.state || 'STEP_PENDING',
          content: partialImage?.prompt || 'Waiting for prompt...',
          imageBase64: partialImage?.imageBase64,
          footer: imageStep?.state === 'STEP_SUCCESS'
            ? '✓ Generated'
            : imageStep?.state === 'STEP_PROGRESS'
            ? 'Generating...'
            : 'Pending',
          hasTarget: true,
          hasSource: true,
        },
      });
    }

    // Complete Node
    generatedNodes.push({
      id: 'complete',
      type: 'workflow',
      position: { x: 1400, y: 200 },
      data: {
        label: 'Workflow Complete',
        description: 'Final result aggregation',
        state: status.isComplete
          ? (status.workflowState === 'RUN_SUCCESS' ? 'STEP_SUCCESS' : 'STEP_FAILED')
          : 'STEP_PENDING',
        content: status.isComplete
          ? `${status.partialImages.length} images generated successfully`
          : `Progress: ${status.progress.percentage}%`,
        footer: status.workflowRunCompletedAt
          ? `Completed at ${new Date(status.workflowRunCompletedAt).toLocaleTimeString()}`
          : 'In progress...',
        hasTarget: true,
        hasSource: false,
      },
    });

    return generatedNodes;
  }, [status, scene, numberOfImages]);

  // Generate edges from workflow status
  const edges = useMemo<Edge[]>(() => {
    if (!status) {
      return [];
    }

    const generatedEdges: Edge[] = [];

    // Helper function to get edge label
    const getEdgeLabel = (state?: StepState) => {
      if (state === 'STEP_SUCCESS') return '✓ Done';
      if (state === 'STEP_PROGRESS') return '⏳ Processing';
      if (state === 'STEP_FAILED') return '✗ Failed';
      return '⏸ Waiting';
    };

    // Start → Prompts
    const promptStep = status.steps.find(s => s.stepName === 'generate-prompts');
    generatedEdges.push({
      id: 'edge-start-prompts',
      source: 'start',
      target: 'prompts',
      type: 'smoothstep',
      animated: promptStep?.state === 'STEP_PROGRESS' || promptStep?.state === 'STEP_SUCCESS',
      label: getEdgeLabel(promptStep?.state),
      labelStyle: {
        fill: promptStep?.state === 'STEP_SUCCESS' ? '#10b981' : '#3b82f6',
        fontWeight: 600,
        fontSize: 12,
      },
      labelBgStyle: { fill: 'white', fillOpacity: 0.9 },
      style: {
        stroke: promptStep?.state === 'STEP_SUCCESS' ? '#10b981' : '#3b82f6',
        strokeWidth: 2.5,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: promptStep?.state === 'STEP_SUCCESS' ? '#10b981' : '#3b82f6',
        width: 20,
        height: 20,
      },
    });

    // Prompts → Images (parallel)
    for (let i = 1; i <= numberOfImages; i++) {
      const imageStep = status.steps.find(s => s.stepName === `generate-image-${i}`);
      const isActive = imageStep?.state === 'STEP_PROGRESS' || imageStep?.state === 'STEP_SUCCESS';
      const color = imageStep?.state === 'STEP_SUCCESS' ? '#10b981' : imageStep?.state === 'STEP_FAILED' ? '#ef4444' : '#3b82f6';

      generatedEdges.push({
        id: `edge-prompts-image-${i}`,
        source: 'prompts',
        target: `image-${i}`,
        type: 'smoothstep',
        animated: isActive,
        label: getEdgeLabel(imageStep?.state),
        labelStyle: {
          fill: color,
          fontWeight: 600,
          fontSize: 11,
        },
        labelBgStyle: { fill: 'white', fillOpacity: 0.9 },
        style: {
          stroke: color,
          strokeWidth: 2.5,
          strokeDasharray: imageStep?.state === 'STEP_SUCCESS' ? undefined : '5,5',
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color,
          width: 18,
          height: 18,
        },
      });
    }

    // Images → Complete
    for (let i = 1; i <= numberOfImages; i++) {
      const imageStep = status.steps.find(s => s.stepName === `generate-image-${i}`);
      const isComplete = imageStep?.state === 'STEP_SUCCESS';
      const color = isComplete ? '#10b981' : '#9ca3af';

      generatedEdges.push({
        id: `edge-image-${i}-complete`,
        source: `image-${i}`,
        target: 'complete',
        type: 'smoothstep',
        animated: isComplete && status.isComplete,
        label: isComplete ? '✓' : '⏸',
        labelStyle: {
          fill: color,
          fontWeight: 600,
          fontSize: 14,
        },
        labelBgStyle: { fill: 'white', fillOpacity: 0.8 },
        style: {
          stroke: color,
          strokeWidth: 2,
          strokeDasharray: isComplete ? undefined : '5,5',
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color,
          width: 16,
          height: 16,
        },
      });
    }

    return generatedEdges;
  }, [status, numberOfImages]);

  if (!status) {
    return (
      <div className="w-full h-[600px] flex items-center justify-center bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
        <p className="text-gray-500">No workflow data available</p>
      </div>
    );
  }

  return (
    <div className="w-full h-[600px] border rounded-lg overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        connectionLineType={ConnectionLineType.SmoothStep}
        defaultEdgeOptions={{
          type: 'smoothstep',
        }}
      >
        <Background />
        <Controls />
        <MiniMap
          nodeColor={(node) => {
            const state = node.data.state as StepState;
            if (state === 'STEP_SUCCESS') return '#10b981';
            if (state === 'STEP_PROGRESS') return '#3b82f6';
            if (state === 'STEP_FAILED') return '#ef4444';
            return '#9ca3af';
          }}
          className="bg-white/90"
        />
      </ReactFlow>
    </div>
  );
}
