// Shapes match Figma's REST API — GET /v1/files/:file_key/variables/local
// https://www.figma.com/developers/api#variables

export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface VariableAlias {
  type: "VARIABLE_ALIAS";
  id: string;
}

export type VariableValue = RGBA | number | string | boolean | VariableAlias;

export type ResolvedType = "BOOLEAN" | "FLOAT" | "STRING" | "COLOR";

export interface FigmaVariable {
  id: string;
  name: string;
  key: string;
  variableCollectionId: string;
  resolvedType: ResolvedType;
  valuesByMode: Record<string, VariableValue>;
  description?: string;
  hiddenFromPublishing: boolean;
}

export interface FigmaVariableMode {
  modeId: string;
  name: string;
}

export interface FigmaVariableCollection {
  id: string;
  name: string;
  key: string;
  modes: FigmaVariableMode[];
  defaultModeId: string;
  variableIds: string[];
}

export interface LocalVariablesResponse {
  status: number;
  error: boolean;
  meta: {
    variables: Record<string, FigmaVariable>;
    variableCollections: Record<string, FigmaVariableCollection>;
  };
}

export function isVariableAlias(value: VariableValue): value is VariableAlias {
  return typeof value === "object" && value !== null && "type" in value && value.type === "VARIABLE_ALIAS";
}

export function isRgba(value: VariableValue): value is RGBA {
  return typeof value === "object" && value !== null && "r" in value && "g" in value && "b" in value;
}
