import { useState } from "react";
import { FormField, type FormFieldProps, fieldId } from "./form-field";

type PasswordFieldProps = Omit<FormFieldProps, "type" | "trailing"> & {
  /** How the show/hide button names this field; set it when a form has two passwords. */
  toggleName?: string;
};

export function PasswordField({ toggleName = "password", ...props }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const action = visible ? "Hide" : "Show";

  return (
    <FormField
      {...props}
      type={visible ? "text" : "password"}
      spellCheck={false}
      autoCapitalize="none"
      trailing={
        <button
          type="button"
          aria-label={`${action} ${toggleName}`}
          aria-controls={fieldId(props.name)}
          onClick={() => setVisible((current) => !current)}
          className="absolute inset-y-1 right-1 rounded-md px-3 text-[0.9375rem] font-semibold text-primary transition-colors hover:bg-accent hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {action}
        </button>
      }
    />
  );
}
