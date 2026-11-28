import type { ComponentPropsWithoutRef, ReactNode } from "react";

type Choice = { value: string; label: string; disabled?: boolean };
type Props = { name: string; label: string; options: readonly Choice[]; defaultValue?: string; required?: boolean; };

// Real radio controls retain native keyboard navigation and FormData semantics.
export default function DesignChoices({ name, label, options, defaultValue, required = false }: Props) {
  return <fieldset className="min-w-0">
    <legend className="mb-3 block text-sm font-semibold">{label}</legend>
    <div className="rf-options">
      {options.map(option => <label key={option.value} className="rf-choice">
        <input type="radio" name={name} value={option.value} defaultChecked={defaultValue === option.value} required={required} disabled={option.disabled}/>
        <span>{option.label}</span>
      </label>)}
    </div>
  </fieldset>;
}

export function DesignCheckbox({ children, className = "", ...props }: Omit<ComponentPropsWithoutRef<"input">,"type" | "children"> & { children: ReactNode }) {
  return <label className={`rf-choice ${className}`}><input {...props} type="checkbox"/><span>{children}</span></label>;
}
