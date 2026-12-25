import { count } from "../../stages/count.ts";
import type { RestButtonProps } from "./rest-button-props.ts";

export function RestButton({ hiddenCount, onShow }: RestButtonProps) {
  return (
    hiddenCount > 0 && (
      <button className="small-button rest-button" type="button" onClick={onShow}>
        Show the rest ({count(hiddenCount, "line")})
      </button>
    )
  );
}
