export interface SuggestionMenuProps {
  label: string;
  suggestions: string[];
  onChoose: (index: number) => void;
}
