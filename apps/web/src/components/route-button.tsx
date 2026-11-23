import { Button, type ButtonProps } from "antd";
import { useHref, useLinkClickHandler, type To } from "react-router";

export function RouteButton({
  to,
  state,
  ...props
}: Omit<ButtonProps, "href" | "onClick"> & { to: To; state?: unknown }) {
  const href = useHref(to);
  const handleClick = useLinkClickHandler<HTMLElement>(to, {
    target: props.target,
    state,
  });
  return <Button {...props} href={href} onClick={handleClick} />;
}
