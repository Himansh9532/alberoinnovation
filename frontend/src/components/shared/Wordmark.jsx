import WiredType from "./WiredType.jsx";
import { WORDMARK_ART } from "./wordmark-art.js";
import "./wordmark.css";

/** The footer wordmark: "Albero" solid, "AI" as the network. */
export default function Wordmark() {
  return <WiredType art={WORDMARK_ART} className="wordmark-band" innerClassName="wrap" />;
}
