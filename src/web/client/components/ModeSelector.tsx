import CheckIcon from "@mui/icons-material/Check";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import SettingsBrightnessOutlinedIcon from "@mui/icons-material/SettingsBrightnessOutlined";
import IconButton from "@mui/material/IconButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import { useState } from "react";

import type { ModePreference } from "../theme.js";
import { useThemePreference } from "./AppThemeProvider.js";

const MODE_OPTIONS: ReadonlyArray<{
  readonly value: ModePreference;
  readonly label: string;
  readonly Icon: typeof LightModeOutlinedIcon;
}> = [
  { value: "system", label: "System", Icon: SettingsBrightnessOutlinedIcon },
  { value: "light", label: "Light", Icon: LightModeOutlinedIcon },
  { value: "dark", label: "Dark", Icon: DarkModeOutlinedIcon }
];

export function ModeSelector() {
  const { mode, resolvedMode, setMode } = useThemePreference();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);
  const TriggerIcon = resolvedMode === "dark" ? DarkModeOutlinedIcon : LightModeOutlinedIcon;

  const select = (value: ModePreference) => {
    setMode(value);
    setAnchorEl(null);
  };

  return (
    <>
      <Tooltip title="Mode">
        <IconButton
          size="small"
          aria-label="Select mode"
          aria-haspopup="true"
          aria-expanded={open ? "true" : undefined}
          onClick={(event) => setAnchorEl(event.currentTarget)}
        >
          <TriggerIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Menu anchorEl={anchorEl} open={open} onClose={() => setAnchorEl(null)}>
        {MODE_OPTIONS.map(({ value, label, Icon }) => (
          <MenuItem key={value} selected={mode === value} onClick={() => select(value)}>
            <ListItemIcon>
              <Icon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{label}</ListItemText>
            {mode === value ? (
              <CheckIcon fontSize="small" sx={{ ml: 1.5, color: "primary.main" }} />
            ) : null}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
