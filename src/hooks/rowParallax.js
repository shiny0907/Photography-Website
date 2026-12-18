/*
  Sideways parallax for the Work page rows: each photo sits a little larger than its
  frame and slides the other way as the frame crosses the screen, so it seems to lie
  deeper than the row. Shared by the rows (Work.jsx) and photo mode (Focus.jsx), which
  starts from exactly these values and blends into its own, so nothing jumps.
*/
export const ROW_SCALE = 1.3;
// how far it slides each way, as a share of the frame's width: under (ROW_SCALE - 1) / 2,
// so the frame never shows an edge
export const ROW_DRIFT = 0.13;

/* d: frame centre minus screen centre (px); half: half the screen width; w: frame width */
export const rowShift = (d, half, w) => -Math.max(-1, Math.min(1, d / half)) * ROW_DRIFT * w;
