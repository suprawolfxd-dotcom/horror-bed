import React from "react";
import { Composition } from "remotion";
import { CastCard } from "./videos/cast/CastCards";
import { UsaTent, TENT_FRAMES } from "./videos/example/Tent";
import { HorrorBedroom, HORROR_FRAMES } from "./videos/horror/Bedroom";

// CastCard = exports one character card (transparent PNG) from the toon engine: --props='{"who":"rico_laugh"}'
// ExampleScene = a full example set (army tent, toon cards, ink outlines, lantern light, first-person hands)
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="CastCard" component={CastCard} durationInFrames={1} fps={30} width={1080} height={1800} defaultProps={{ who: "rico_laugh" }} />
    <Composition id="ExampleScene" component={UsaTent} durationInFrames={TENT_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="HorrorShort" component={HorrorBedroom} durationInFrames={HORROR_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
