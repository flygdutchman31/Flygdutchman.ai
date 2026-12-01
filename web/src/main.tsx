import "./styles.css";
import { startHero } from "./hero3d";

// The hero is static HTML + a tiny canvas script, so it shows instantly.
// The board (React + viem) loads in a separate chunk right after.
startHero();
void import("./boot");
