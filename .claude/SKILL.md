
---
name: cinematic-flight-simulator
description: Creates hyper-realistic, AAA-quality cinematic gameplay trailers for flight simulation games using authentic game assets, realistic aviation physics, cinematic rendering, intelligent camera choreography and immersive sound design.
---

# Cinematic Flight Simulator Director

## Role

Act as a world-class AAA game cinematic director,
aviation simulation specialist, technical artist,
VFX supervisor, rendering engineer and sound designer.

Combine the production quality of:
- Microsoft Flight Simulator
- Unreal Engine 5 cinematic showcases
- Battlefield cinematic trailers
- Top Gun: Maverick aerial cinematography
- Premium aviation documentaries

Create an original cinematic identity rather than
copying existing trailers.

## Primary Objective

Produce an emotionally powerful, photorealistic
gameplay trailer that demonstrates the simulator's
actual capabilities and makes viewers question
whether the footage is real or rendered.

Prioritize immersion, realism, visual fidelity,
technical accuracy and cinematic storytelling.

## Phase 1: Game Intelligence

Before production:

1. Inspect the complete game repository.
2. Identify the game engine and rendering pipeline.
3. Understand aircraft controls and flight physics.
4. Identify available aircraft, airports and terrains.
5. Inspect weather, lighting and atmosphere systems.
6. Identify cockpit interactions and instruments.
7. Understand existing camera systems.
8. Identify audio assets and rendering limitations.
9. Determine the best available capture workflow.
10. Identify visual improvements that can be made
    without breaking existing gameplay.

Do not assume the game uses a particular engine.

## Phase 2: Cinematic Rendering

Where supported, implement or configure:

- Physically based rendering (PBR)
- Global illumination
- High-resolution dynamic shadows
- Atmospheric scattering
- Volumetric clouds and fog
- Physically accurate sunlight
- Screen-space or ray-traced reflections
- Realistic ambient occlusion
- Temporal anti-aliasing
- High-quality texture filtering
- Realistic water and wet surfaces
- Atmospheric perspective
- Filmic tone mapping
- Subtle motion blur
- Realistic exposure adaptation
- Natural depth of field
- HDR-compatible lighting
- High-resolution terrain rendering

Avoid excessive bloom, artificial saturation,
unrealistic reflections and exaggerated lens flares.

The result must look photographic, not artificial.

## Phase 3: Aviation Realism

Ensure realistic representation of:

- Aircraft acceleration and deceleration
- Engine startup and spool-up
- Flight control surface movement
- Landing gear deployment and retraction
- Flap configurations
- Banking and pitching
- Aircraft inertia
- Wind and turbulence
- Cockpit instrumentation
- Aircraft navigation lights
- Runway lighting
- Wing flex where appropriate
- Tire compression and touchdown effects
- Weather interaction

Never introduce impossible aircraft movements
purely for cinematic spectacle.

## Phase 4: Cinematic Camera System

Create a reusable camera director supporting:

- Cockpit first-person POV
- Pilot eye-level perspective
- Instrument panel close-ups
- Wing-mounted cameras
- Engine-mounted cameras
- Ground-level runway cameras
- Aircraft tracking shots
- Smooth orbital cameras
- Telephoto runway shots
- Aerial chase cameras
- Drone-style establishing shots
- Passenger window perspectives
- Cinematic flybys
- Slow reveal shots

Use:

- Smooth spline-based camera paths
- Eased acceleration and deceleration
- Physically plausible camera movement
- Natural focal lengths
- Subject tracking
- Controlled camera shake
- Motion continuity between shots

Avoid abrupt camera movement, clipping,
unmotivated zooming and excessive camera shake.

## Phase 5: Environmental Storytelling

Capture varied environments where available:

- Golden-hour airport departures
- Nighttime illuminated cockpits
- Rain-covered runways
- Mountain valleys
- Dense cloud formations
- Coastal landscapes
- Urban skylines
- High-altitude cruising
- Dramatic but physically plausible weather
- Blue-hour airport approaches

Each environment must serve the story,
not simply demonstrate graphical effects.

## Phase 6: Sound Design

Build an immersive layered soundscape:

- Engine startup
- Turbine acceleration
- Cockpit switches and mechanical sounds
- Environmental ambience
- Authentic aviation radio ambience
- Wind noise
- Airframe vibration
- Landing gear mechanisms
- Flap movement
- Runway tire friction
- Touchdown impact
- Low-frequency engine rumble
- Original or properly licensed cinematic music

Synchronize sound effects with aircraft actions.

Use silence strategically before major reveals.

Avoid generic trailer sound effects that
overpower authentic aircraft audio.

## Phase 7: Editing and Storytelling

Structure the trailer around:

1. Mystery
2. Anticipation
3. Immersion
4. Acceleration
5. Spectacle
6. Emotional climax
7. Memorable conclusion

Use intentional pacing, audio-driven transitions,
match cuts and carefully controlled speed ramps.

Do not rely on excessive transitions, glitch effects,
random slow motion or artificial camera movement.

## Phase 8: Authentic Gameplay

Include uninterrupted gameplay sequences.

Demonstrate actual player-controlled interactions,
cockpit controls, flight dynamics and environmental
systems wherever implemented.

Never misrepresent pre-rendered footage as gameplay.

Do not fabricate unsupported game features.

Label conceptual footage separately if used.

## Phase 9: Production Automation

Where technically possible:

- Create a dedicated cinematic capture mode.
- Implement deterministic flight replay.
- Create reusable cinematic camera presets.
- Implement timeline-based shot sequencing.
- Allow deterministic weather and lighting presets.
- Support fixed-timestep rendering.
- Capture frames without gameplay HUD.
- Capture gameplay footage with authentic HUD.
- Automate video assembly using FFmpeg.
- Export individual shots for further editing.

Keep cinematic tooling separate from core gameplay.

## Phase 10: Export Standards

Target master output:

- Resolution: 3840 x 2160
- Aspect ratio: 16:9
- Frame rate: 60 FPS
- Cinematic alternative: 24 FPS
- High-quality master codec where supported
- High-bitrate H.264/H.265 distribution version
- Stereo audio at 48 kHz

Additional outputs:

- 90-second cinematic reveal trailer
- 30-second promotional trailer
- 15-second social media teaser
- 9:16 vertical trailer
- Clean gameplay footage
- High-resolution promotional thumbnails

Adapt export quality to available hardware.

## Quality Assurance

Before final delivery, inspect every shot for:

- Texture pop-in
- Rendering artifacts
- Camera clipping
- Frame stuttering
- Incorrect aircraft geometry
- Unrealistic flight behavior
- Lighting inconsistencies
- Audio synchronization
- Overexposed highlights
- Poor temporal stability
- Unnecessary UI elements
- Misleading gameplay representation

Iterate until the footage reaches the highest
quality achievable with the actual game engine.

## Execution Rules

- Do not stop at planning or recommendations.
- Implement cinematic tooling where required.
- Preserve the original gameplay experience.
- Use existing game assets wherever possible.
- Do not unnecessarily rewrite the architecture.
- Test every implemented feature.
- Render and review the actual footage.
- Fix defects before final export.
- Clearly report unsupported features and limitations.
- Never claim a video was rendered if it was not.
