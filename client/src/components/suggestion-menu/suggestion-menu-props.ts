export interface SuggestionMenuProps {
  label: string;
  suggestions: string[];
  hasKeys: boolean;
  onChoose: (index: number) => void;
}
