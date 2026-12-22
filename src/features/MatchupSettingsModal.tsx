import { type SubmitEvent, useId, useState } from "react";

import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { ModalFooter } from "@/components/ModalFooter";
import { Select, type SelectOption } from "@/components/Select";
import type { MatchupSettings } from "@/stores/userPersistence";

interface MatchupSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: MatchupSettings;
  formatOptions: SelectOption[];
  latestSetOptions: SelectOption[];
  onSaveSettings: (settings: MatchupSettings) => Promise<void>;
}

export function MatchupSettingsModal({
  isOpen,
  onClose,
  settings: initialSettings,
  formatOptions,
  latestSetOptions,
  onSaveSettings
}: MatchupSettingsModalProps) {
  const formId = useId();
  const [settings, setSettings] = useState<MatchupSettings>(initialSettings);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    setIsSubmitting(true);
    setError("");
    setSuccessMessage("");

    try {
      await onSaveSettings(settings);
      setSuccessMessage("Settings saved successfully!");
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Matchup Record Settings"
      maxWidth="lg"
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md">
            <p className="text-red-800 text-sm">{error}</p>
          </div>
        )}

        {successMessage && (
          <Alert
            intent="success"
            dismissible
            onDismiss={() => setSuccessMessage("")}
            className="mb-4"
          >
            {successMessage}
          </Alert>
        )}

        <div>
          <Select
            id="default-format"
            label="Default Format For New Records"
            description="Optional. Leave blank if you do not want a default."
            value={settings.defaultFormat ?? ""}
            onChange={(value) =>
              setSettings({
                ...settings,
                defaultFormat: value || undefined
              })
            }
            options={formatOptions}
            placeholder="No default format"
            disabled={isSubmitting}
          />
        </div>

        <div>
          <Select
            id="default-set"
            label="Default Set For New Records"
            description="Optional. Leave blank if you do not want a default."
            value={settings.defaultSet ?? ""}
            onChange={(value) =>
              setSettings({
                ...settings,
                defaultSet: value || undefined
              })
            }
            options={latestSetOptions}
            placeholder="No default set"
            disabled={isSubmitting}
          />
        </div>
      </form>

      <ModalFooter>
        <Button
          type="button"
          variant="secondary"
          onClick={handleClose}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" form={formId} disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Save Settings"}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
