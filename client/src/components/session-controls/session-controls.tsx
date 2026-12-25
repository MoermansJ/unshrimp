import { useCallback } from "react";
import type { MenuOption } from "../menu/menu-option.ts";
import { Picker } from "../picker/picker.tsx";
import { describeModes } from "./describe-modes.ts";
import { EFFORT_NAMES } from "./effort-names.ts";
import { MODE_OPTIONS } from "./mode-options.ts";
import { OpenPicker } from "./open-picker.ts";
import type { SessionControlsProps } from "./session-controls-props.ts";

const CLAUDE_DEFAULT: MenuOption = {
  label: "Use Claude default",
  description: "Follow your Claude settings, also when they change later.",
};

export function SessionControls({ settings, openPicker, onOpen, onMode, onModel, onEffort }: SessionControlsProps) {
  const { mode, agent, remembered } = settings;
  const currentMode = MODE_OPTIONS.findIndex((option) => option.mode === mode);
  const openMode = useCallback((isOpen: boolean) => onOpen(isOpen ? OpenPicker.Mode : undefined), [onOpen]);
  const openModel = useCallback((isOpen: boolean) => onOpen(isOpen ? OpenPicker.Model : undefined), [onOpen]);
  const openEffort = useCallback((isOpen: boolean) => onOpen(isOpen ? OpenPicker.Effort : undefined), [onOpen]);

  return (
    <>
      <Picker
        name="Approval mode"
        value={MODE_OPTIONS[currentMode].label}
        options={describeModes(agent?.autoUnavailable)}
        current={currentMode}
        isOpen={openPicker === OpenPicker.Mode}
        onOpenChange={openMode}
        onChoose={(index) => onMode(MODE_OPTIONS[index].mode)}
      />
      {agent && (
        <>
          <Picker
            name="Model"
            value={agent.model.name}
            options={[CLAUDE_DEFAULT, ...agent.models.map(({ name, description }) => ({ label: name, description }))]}
            current={remembered.model === undefined ? 0 : agent.models.findIndex(({ id }) => id === agent.model.id) + 1}
            isOpen={openPicker === OpenPicker.Model}
            onOpenChange={openModel}
            onChoose={(index) => onModel(agent.models[index - 1]?.id)}
          />
          <Picker
            name="Effort"
            value={agent.effort ? `${EFFORT_NAMES[agent.effort]} effort` : "No effort levels"}
            options={[CLAUDE_DEFAULT, ...agent.model.effortLevels.map((level) => ({ label: EFFORT_NAMES[level] }))]}
            current={
              remembered.effort === undefined || agent.effort === undefined
                ? 0
                : agent.model.effortLevels.indexOf(agent.effort) + 1
            }
            disabledReason={
              agent.model.effortLevels.length === 0 ? `${agent.model.name} has no effort levels to choose from.` : undefined
            }
            isOpen={openPicker === OpenPicker.Effort}
            onOpenChange={openEffort}
            onChoose={(index) => onEffort(agent.model.effortLevels[index - 1])}
          />
        </>
      )}
    </>
  );
}
