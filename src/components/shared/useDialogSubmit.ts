import { useEffect, useState } from "react";

/**
 * Submit handling for a form dialog: waits for the save, closes only once it succeeded, and otherwise keeps the
 * dialog open with the server's message so nothing typed is lost. Dialogs used to close the moment Submit was
 * pressed, and a rejected save (a class time clash, too little stock) wiped the form.
 *
 * `open` resets the error each time the dialog opens.
 */
export function useDialogSubmit<T>(
  onSubmit: (values: T) => Promise<unknown>,
  onOpenChange: (open: boolean) => void,
  open: boolean,
) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  const submit = async (values: T) => {
    setError(null);
    setPending(true);
    try {
      await onSubmit(values);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return { submit, error, pending };
}
