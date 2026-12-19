import { useEffect, useState } from "react";
import { whenPageReady } from "../loader.js";

/* false until the page's first-screen photos are in (loader.js); photos further down wait for it */
export function usePageReady() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let live = true;
    whenPageReady().then(() => live && setOk(true));
    return () => {
      live = false;
    };
  }, []);
  return ok;
}
