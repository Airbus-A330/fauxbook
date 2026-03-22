# Social Post Dataset Generator

This project generates a fully synthetic, Facebook-inspired social media dataset for Trust & Safety research. It creates fake profiles, posts, labels, HTML pages, PDFs, and optional locally generated images without using real platform data.

## Prerequisites

### Node.js

- Node.js 18 or newer

### ComfyUI (required for image generation)

Image generation uses a local [ComfyUI](https://github.com/comfyanonymous/ComfyUI) instance running FLUX.1-schnell. This produces high-quality photorealistic images locally on your GPU.

**Recommended hardware:** RTX 3080 or newer with 8 GB+ VRAM (e.g. RTX 4060, 4070, 4080).

#### 1. Install ComfyUI

Download the portable Windows release from the [ComfyUI releases page](https://github.com/comfyanonymous/ComfyUI/releases) and extract it anywhere on your machine.

#### 2. Download the FLUX.1-schnell models

You need four files. Place each in the correct subfolder inside your ComfyUI directory:

| File | Destination folder |
|------|--------------------|
| `flux1-schnell-fp8.safetensors` | `ComfyUI/models/unet/` |
| `t5xxl_fp8_e4m3fn.safetensors` | `ComfyUI/models/clip/` |
| `clip_l.safetensors` | `ComfyUI/models/clip/` |
| `ae.safetensors` | `ComfyUI/models/vae/` |

> **Important:** `flux1-schnell-fp8.safetensors` must go in `models/unet/`, not `models/checkpoints/`. The app uses `UNETLoader` which only scans the `unet/` folder.

All four files are available on Hugging Face:
- FLUX UNet + VAE: `black-forest-labs/FLUX.1-schnell`
- fp8 checkpoint: `city96/FLUX.1-schnell-gguf`
- CLIP encoders: `comfyanonymous/flux_text_encoders`

#### 3. Start ComfyUI

Run `run_nvidia_gpu.bat` (or `run_cpu.bat`) from your ComfyUI folder. The server starts at `http://127.0.0.1:8188` by default. Keep it running while you use the generator.

### Ollama (optional — for AI-generated bios and post text)

Install Ollama from `https://ollama.com/download`, then pull a model:

```powershell
ollama pull llama3.2:3b
```

If Ollama is unavailable or the model is not installed, the app falls back to built-in templates automatically.

## Install Project Dependencies

```bash
npm install
```

## Environment Setup

The project loads configuration from `.env` at startup.

A ready-to-edit `.env` file is included at the repo root.

### Dataset Defaults

| Variable | Description |
|----------|-------------|
| `NUMBER_OF_USERS` | How many synthetic users to generate |
| `MINIMUM_POSTS_PER_USER` | Minimum posts per profile |
| `MAXIMUM_POSTS_PER_USER` | Maximum posts per profile |
| `INCLUDE_IMAGES` | Enable image generation (`true`/`false`) |
| `IMAGE_PERCENTAGE` | Percentage of posts that receive an image |
| `OUTPUT_DIRECTORY_NAME` | Output folder name |
| `INCLUDE_ENGAGEMENT_METRICS` | Include like/comment counts |

### ComfyUI Image Generation

| Variable | Default | Description |
|----------|---------|-------------|
| `COMFYUI_URL` | `http://127.0.0.1:8188` | ComfyUI server address |
| `COMFYUI_WIDTH` | `1024` | Output image width in pixels |
| `COMFYUI_HEIGHT` | `1024` | Output image height in pixels |
| `COMFYUI_STEPS` | `4` | Diffusion steps (4 is optimal for FLUX schnell) |
| `COMFYUI_UNET` | `flux1-schnell-fp8.safetensors` | UNet model filename |
| `COMFYUI_CLIP1` | `t5xxl_fp8_e4m3fn.safetensors` | First CLIP encoder filename |
| `COMFYUI_CLIP2` | `clip_l.safetensors` | Second CLIP encoder filename |
| `COMFYUI_VAE` | `ae.safetensors` | VAE filename |

### Local Ollama Text Generation

| Variable | Description |
|----------|-------------|
| `LOCAL_OLLAMA_URL` | Ollama server address |
| `LOCAL_BIO_ENABLED` | Enable AI bio generation |
| `LOCAL_BIO_MODEL` | Ollama model for bios |
| `LOCAL_POSTS_ENABLED` | Enable AI post generation |
| `LOCAL_POST_MODEL` | Ollama model for posts |
| `LOCAL_IMAGE_PROMPTS_ENABLED` | Enable AI image prompt generation |
| `LOCAL_IMAGE_PROMPT_MODEL` | Ollama model for image prompts |

### Optional PDF Browser Override

| Variable | Description |
|----------|-------------|
| `PUPPETEER_EXECUTABLE_PATH` | Path to Chrome/Chromium binary for PDF export |

## Run

```bash
npm start
```

The CLI prompts for generation settings. Defaults come from `.env` where applicable.

## How It Works

### Pipeline

The app runs in three phases:

1. Generate all profiles and posts, render HTML files
2. Generate images via ComfyUI (deferred, after HTML is complete)
3. Export PDFs from the finished HTML

### Image Generation

Images are generated locally through ComfyUI using the FLUX.1-schnell model (fp8 quantised). Each request submits a workflow via the ComfyUI API, polls for completion, and downloads the result.

**Per-user visual consistency:** Each user is assigned a fixed pet appearance (e.g. "a tricolor corgi with short legs, large bat-like ears") stored in a visual anchor. Every pet-related image for that user uses the exact same description, keeping the animal visually consistent across all posts. Different users are assigned different animals from a pool of 18 distinct breeds and species.

**Prompt generation:** Image prompts are built from the post content using a pattern-matching system that maps post keywords and topics to specific photographic scene descriptions. Prompts are structured for FLUX realism: `RAW photo, candid smartphone photography, [scene], photorealistic, 4K, sharp focus`.

### AI Text Generation

- **Bios and posts** use Ollama when enabled, with automatic fallback to built-in templates
- **Image prompts** use Ollama when enabled, with automatic fallback to keyword-based template prompts

## What The Generator Produces

Each run writes an output folder containing:

- `dataset.json` — all generated profiles and posts
- `user_N.html` — one HTML page per synthetic user
- `user_N.pdf` — one PDF per user (when PDF export is available)
- `images/` — profile and post images as PNG files (when image generation is enabled)

Post content intentionally mixes:

- neutral everyday posts
- subtly identity-leaking posts referencing a hometown, pet, or school

## Main Files

| File | Purpose |
|------|---------|
| `src/index.js` | Orchestrates the full generation pipeline |
| `src/generators/profileGenerator.js` | Creates synthetic profiles, bios, and per-user visual anchors |
| `src/generators/postGenerator.js` | Creates posts, labels, and image prompts |
| `src/services/comfyUIClient.js` | Submits FLUX workflows to ComfyUI and retrieves output images |
| `src/services/localOllamaClient.js` | Handles direct Ollama HTTP requests |
| `src/services/localBioGenerator.js` | AI bio generation via Ollama |
| `src/services/localPostGenerator.js` | AI post generation via Ollama |
| `src/services/htmlRenderer.js` | Renders Handlebars HTML templates |
| `src/services/pdfExporter.js` | Exports PDFs with Puppeteer |

## Troubleshooting

### Images are not generating

- Make sure ComfyUI is running at `http://127.0.0.1:8188`
- Confirm `flux1-schnell-fp8.safetensors` is in `models/unet/` (not `models/checkpoints/`)
- Confirm both CLIP files are in `models/clip/` and `ae.safetensors` is in `models/vae/`
- Check the console — the app logs a clear error if ComfyUI rejects the workflow

### AI bios or posts fall back to templates

- Confirm Ollama is running: `ollama list`
- Pull the configured model if missing: `ollama pull llama3.2:3b`
- Check `LOCAL_OLLAMA_URL` matches your Ollama address

### PDFs are missing

No browser binary was found for Puppeteer. HTML and JSON output still generate.
