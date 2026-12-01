import "./styles.css";
import { startHero } from "./hero3d";
import { startIntro } from "./intro";
import { initSound } from "./sound";

// Intro, header and hero are static HTML + small canvas scripts, so they show instantly.
// The board (React + viem) loads in a separate chunk while the intro plays.
initSound();
startIntro(startHero);
void import("./boot");
