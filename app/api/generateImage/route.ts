import { serve } from "@upstash/workflow/nextjs";
import { generateObject, experimental_generateImage as generateImage } from "ai";
import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import { z } from "zod";
import type {
  ImageWorkflowPayload,
  ImageGenerationResult,
} from "@/types/workflow";

const bedrock = createAmazonBedrock({
  region: "us-east-1",
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  sessionToken: process.env.AWS_SESSION_TOKEN,
});

export const { POST } = serve<ImageWorkflowPayload>(
  async (context) => {
    const { scene, numberOfImages = 3 } = context.requestPayload;

    console.log(`Starting image workflow for scene: "${scene}"`);

    // Step 1: Generate prompt variations using Claude with structured output
    const prompts = await context.run("generate-prompts", async () => {
      try {
        const { object } = await generateObject({
          model: bedrock("us.anthropic.claude-sonnet-4-5-20250929-v1:0"),
          output: "array",
          schema: z.object({
            prompt: z
              .string()
              .describe(
                "A detailed 1-2 sentence image generation prompt describing the scene vividly",
              ),
            aspect: z
              .string()
              .describe(
                "Brief description of what unique aspect or interpretation of the scene this prompt captures",
              ),
          }),
          prompt: `You are a creative AI that generates diverse image prompts. Given a scene description, create ${numberOfImages} distinct and creative variations of image prompts that capture different aspects, perspectives, or interpretations of the scene.

Scene: "${scene}"

Generate ${numberOfImages} unique prompts, each focusing on a different:
- Time of day or lighting
- Emotional tone or atmosphere
- Visual style or artistic interpretation
- Specific detail or element of the scene
- Camera angle or composition

Each prompt should be vivid and descriptive (1-2 sentences) to generate high-quality images.`,
        });

        console.log(
          "Generated prompts:",
          object.map((p) => `${p.aspect}: ${p.prompt}`),
        );

        // Extract just the prompts from the structured output
        return object.map((item) => item.prompt);
      } catch (error) {
        console.error("Failed to generate prompts:", error);
        throw error;
      }
    });

    console.log(`Generated ${prompts.length} prompts, starting image generation`);

    // Step 2-N: Generate images in parallel for each prompt
    const images = await Promise.all(
      prompts.map(async (prompt, index) => {
        return await context.run(`generate-image-${index + 1}`, async () => {
          try {
            console.log(
              `Generating image ${index + 1}/${prompts.length}: ${prompt.substring(0, 50)}...`,
            );

            const { image } = await generateImage({
              model: bedrock.image("amazon.nova-canvas-v1:0"),
              prompt: prompt,
              size: "512x512",
              // Bedrock seed must be <= 2147483646 (32-bit int max)
              // Use modulo to ensure it stays within range while maintaining uniqueness
              seed: (Date.now() % 1000000) * 1000 + index,
              providerOptions: {
                bedrock: {
                  quality: "standard",
                  cfgScale: 7.5,
                },
              },
            });

            // Convert image to base64
            const base64 = image.base64;

            console.log(
              `Successfully generated image ${index + 1}/${prompts.length}`,
            );

            return {
              prompt,
              imageBase64: base64,
              index: index + 1,
            };
          } catch (error) {
            console.error(`Failed to generate image ${index + 1}:`, error);
            throw error;
          }
        });
      }),
    );

    // Final result
    const result: ImageGenerationResult = {
      scene,
      images,
      generatedAt: Date.now(),
    };

    console.log(
      `Workflow completed successfully! Generated ${images.length} images for scene: "${scene}"`,
    );

    return result;
  },
  {
    retries: 2,
    verbose: true,
  },
);
