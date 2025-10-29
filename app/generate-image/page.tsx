"use client";

import { useState, useEffect } from "react";
import { triggerImageWorkflow, getWorkflowStatus } from "@/app/actions";
import type { WorkflowStatus, GeneratedImage } from "@/types/workflow";
import { WorkflowVisualizer } from "@/components/workflow-visualizer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CheckCircle2, Clock, XCircle, Loader2, Sparkles } from "lucide-react";

export default function GenerateImagePage() {
  // Form state
  const [scene, setScene] = useState("");
  const [numberOfImages, setNumberOfImages] = useState(3);
  const [loading, setLoading] = useState(false);

  // Workflow state
  const [workflowRunId, setWorkflowRunId] = useState<string | null>(null);
  const [status, setStatus] = useState<WorkflowStatus | null>(null);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [error, setError] = useState<string | null>(null);

  // View mode
  const [viewMode, setViewMode] = useState<"grid" | "workflow">("grid");

  // Poll workflow status
  useEffect(() => {
    if (!workflowRunId) return;

    let intervalId: NodeJS.Timeout;

    const pollStatus = async () => {
      const newStatus = await getWorkflowStatus(workflowRunId);
      if (newStatus) {
        setStatus(newStatus);

        // Update generated images with partial results
        if (newStatus.partialImages.length > 0) {
          setGeneratedImages(newStatus.partialImages);
        }

        // Stop polling if workflow is complete
        if (newStatus.isComplete) {
          setLoading(false);
          if (newStatus.result?.images) {
            setGeneratedImages(newStatus.result.images);
          }

          // Stop polling immediately
          clearInterval(intervalId);
          return;
        }
      }
    };

    // Poll every 2 seconds
    intervalId = setInterval(pollStatus, 2000);

    // Initial poll
    pollStatus();

    return () => clearInterval(intervalId);
  }, [workflowRunId]);

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!scene.trim()) {
      setError("Please enter a scene description");
      return;
    }

    setLoading(true);
    setError(null);
    setWorkflowRunId(null);
    setStatus(null);
    setGeneratedImages([]);

    const response = await triggerImageWorkflow(scene, numberOfImages);

    if (response.success && response.workflowRunId) {
      setWorkflowRunId(response.workflowRunId);
    } else {
      setError(response.error || "Failed to start workflow");
      setLoading(false);
    }
  };

  // Get step icon
  const getStepIcon = (state: string) => {
    switch (state) {
      case "STEP_SUCCESS":
        return <CheckCircle2 className="h-4 w-4 text-green-600" />;
      case "STEP_PROGRESS":
        return <Loader2 className="h-4 w-4 animate-spin text-blue-600" />;
      case "STEP_FAILED":
        return <XCircle className="h-4 w-4 text-red-600" />;
      default:
        return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  return (
    <div className="container mx-auto max-w-7xl p-4 md:p-8">
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-3xl font-bold">
          <Sparkles className="h-8 w-8 text-primary" />
          AI Image Generation Workflow
        </h1>
        <p className="mt-2 text-muted-foreground">
          Generate multiple AI images from a scene description using Upstash Workflow, Claude, and Amazon Nova
        </p>
      </div>

      {/* Form */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Generate Images</CardTitle>
          <CardDescription>
            Describe a scene and choose how many images to generate
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="scene" className="text-sm font-medium">
                Scene Description
              </label>
              <Input
                id="scene"
                placeholder="e.g., A serene Japanese garden with cherry blossoms"
                value={scene}
                onChange={(e) => setScene(e.target.value)}
                disabled={loading}
                className="w-full"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="numberOfImages" className="text-sm font-medium">
                Number of Images: {numberOfImages}
              </label>
              <input
                id="numberOfImages"
                type="range"
                min="1"
                max="5"
                value={numberOfImages}
                onChange={(e) => setNumberOfImages(parseInt(e.target.value))}
                disabled={loading}
                className="w-full"
              />
              <p className="text-xs text-muted-foreground">
                Generate between 1-5 images (more images = longer processing time)
              </p>
            </div>

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Generate Images
                </>
              )}
            </Button>
          </form>

          {error && (
            <div className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-600">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Progress and Results */}
      {status && (
        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "grid" | "workflow")}>
          <TabsList className="mb-4 grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="grid">Progress & Images</TabsTrigger>
            <TabsTrigger value="workflow">Workflow Visualization</TabsTrigger>
          </TabsList>

          {/* Grid View - Progress & Images */}
          <TabsContent value="grid" className="space-y-6">
            {/* Progress Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Workflow Progress</span>
                  <Badge
                    variant={
                      status.workflowState === "RUN_SUCCESS"
                        ? "default"
                        : status.workflowState === "RUN_FAILED"
                        ? "destructive"
                        : "secondary"
                    }
                  >
                    {status.workflowState.replace("RUN_", "")}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  Run ID: {status.workflowRunId}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="font-medium">Overall Progress</span>
                    <span className="text-muted-foreground">
                      {status.progress.percentage}% ({status.progress.completed}/{status.progress.total} steps)
                    </span>
                  </div>
                  <Progress value={status.progress.percentage} className="h-2" />
                </div>

                {/* Step List */}
                <div className="space-y-2">
                  <p className="text-sm font-medium">Steps:</p>
                  <div className="space-y-1">
                    {status.steps.map((step, index) => (
                      <div
                        key={index}
                        className="flex items-center gap-2 rounded-md border p-2 text-sm"
                      >
                        {getStepIcon(step.state)}
                        <span className="flex-1">
                          {step.stepName.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {step.state.replace("STEP_", "")}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Generated Images Section */}
            <Card>
              <CardHeader>
                <CardTitle>Generated Images</CardTitle>
                <CardDescription>
                  {generatedImages.length > 0
                    ? `${generatedImages.length} of ${numberOfImages} images completed`
                    : "Images will appear here as they are generated"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {/* Show placeholder loading cards */}
                  {Array.from({ length: numberOfImages }).map((_, index) => {
                    const image = generatedImages[index];

                    if (image) {
                      return (
                        <Card key={index} className="overflow-hidden">
                          <img
                            src={`data:image/png;base64,${image.imageBase64}`}
                            alt={image.prompt}
                            className="h-64 w-full object-cover"
                          />
                          <CardContent className="p-3">
                            <p className="line-clamp-2 text-xs text-muted-foreground">
                              {image.prompt}
                            </p>
                          </CardContent>
                        </Card>
                      );
                    }

                    return (
                      <Card
                        key={index}
                        className="flex h-64 items-center justify-center border-dashed"
                      >
                        <div className="text-center">
                          <Loader2 className="mx-auto mb-2 h-8 w-8 animate-spin text-muted-foreground" />
                          <p className="text-sm text-muted-foreground">
                            Generating image {index + 1}...
                          </p>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Workflow View - Visualization */}
          <TabsContent value="workflow">
            <Card>
              <CardHeader>
                <CardTitle>Workflow Visualization</CardTitle>
                <CardDescription>
                  Real-time visualization of the workflow execution
                </CardDescription>
              </CardHeader>
              <CardContent>
                <WorkflowVisualizer
                  status={status}
                  scene={scene}
                  numberOfImages={numberOfImages}
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* Empty State */}
      {!status && !loading && (
        <Card className="border-dashed">
          <CardContent className="flex h-64 items-center justify-center">
            <div className="text-center">
              <Sparkles className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
              <p className="text-lg font-medium">Ready to generate images</p>
              <p className="text-sm text-muted-foreground">
                Enter a scene description above to get started
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
