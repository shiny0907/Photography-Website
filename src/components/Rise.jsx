import { cloneElement, isValidElement } from "react";
import { useReveal } from "../hooks/useReveal.js";

/* Wraps every word in a clipping edge, keeping inline elements like <Dim> or <a> intact */
function splitWords(node, key = "w") {
  if (typeof node === "string" || typeof node === "number") {
    return String(node)
      .split(/(\s+)/)
      .filter(Boolean)
      .map((part, i) =>
        /^\s+$/.test(part) ? (
          " "
        ) : (
          <span className="rise-word" key={`${key}-${i}`}>
            <span className="rise-word-inner">{part}</span>
          </span>
        )
      );
  }
  if (Array.isArray(node)) return node.map((n, i) => splitWords(n, `${key}-${i}`));
  if (isValidElement(node)) {
    return cloneElement(node, { key: node.key ?? key }, splitWords(node.props.children, `${key}c`));
  }
  return node;
}

function plainText(node) {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(plainText).join("");
  if (isValidElement(node)) return plainText(node.props.children);
  return "";
}

/*
  <RiseText as="h2">...</RiseText>
  Text that rises line by line from behind its baseline when scrolled into view.
  delay (seconds) lets items in a group follow one another.
*/
export function RiseText({ as: Tag = "p", className = "", delay = 0, children }) {
  const { ref, className: state, style } = useReveal({ delay, lines: true });
  const isList = Tag === "ul" || Tag === "ol";

  return (
    <Tag ref={ref} className={`rise ${state} ${className}`} style={style}>
      {isList ? (
        splitWords(children)
      ) : (
        <>
          <span className="sr-only">{plainText(children).replace(/\s+/g, " ").trim()}</span>
          <span aria-hidden="true">{splitWords(children)}</span>
        </>
      )}
    </Tag>
  );
}

/* A button or small piece that rises as one solid block from behind an edge */
export function Pop({ as: Tag = "div", className = "", delay = 0, children }) {
  const { ref, className: state, style } = useReveal({ delay });
  return (
    <Tag ref={ref} className={`pop ${state} ${className}`} style={style}>
      {children}
    </Tag>
  );
}
