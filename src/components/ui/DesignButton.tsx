import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type Variant = "primary" | "dark" | "outline";
type Common = { children: ReactNode; variant?: Variant; className?: string };
type ButtonProps = Common & Omit<ComponentPropsWithoutRef<"button">, keyof Common> & { href?: never };
type LinkProps = Common & Omit<ComponentPropsWithoutRef<typeof Link>, keyof Common>;

export default function DesignButton(props: ButtonProps | LinkProps) {
  const { variant = "primary", className = "", children, ...rest } = props;
  const classes = `rv-button rv-${variant} ${className}`;
  if (rest.href !== undefined) {
    return <Link {...(rest as Omit<LinkProps, keyof Common>)} className={classes}>{children}</Link>;
  }
  const { type = "button", ...buttonProps } = rest as Omit<ButtonProps, keyof Common>;
  return <button {...buttonProps} type={type} className={classes}>{children}</button>;
}
