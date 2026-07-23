import CheckIcon from "@mui/icons-material/Check";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import SettingsBrightnessOutlinedIcon from "@mui/icons-material/SettingsBrightnessOutlined";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import { useState } from "react";

import { THEMES } from "../theme.js";
import type { ResolvedMode, ThemePreference } from "../theme.js";
import { useThemePreference } from "./AppThemeProvider.js";

function modeIcon(mode: ResolvedMode): typeof LightModeOutlinedIcon {
  return mode === "dark" ? DarkModeOutlinedIcon : LightModeOutlinedIcon;
}

export function ThemeSelector() {
  const { preference, resolvedMode, setPreference } = useThemePreference();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);
  const TriggerIcon = modeIcon(resolvedMode);

  const select = (value: ThemePreference) => {
    setPreference(value);
    setAnchorEl(null);
  };

  return (
    <>
      <Tooltip title="Theme">
        <IconButton
          size="small"
          aria-label="Select theme"
          aria-haspopup="true"
          aria-expanded={open ? "true" : undefined}
          onClick={(event) => setAnchorEl(event.currentTarget)}
        >
          <TriggerIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Menu anchorEl={anchorEl} open={open} onClose={() => setAnchorEl(null)}>
        <MenuItem selected={preference === "system"} onClick={() => select("system")}>
          <ListItemIcon>
            <SettingsBrightnessOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Sync with system</ListItemText>
          {preference === "system" ? (
            <CheckIcon fontSize="small" sx={{ ml: 1.5, color: "primary.main" }} />
          ) : null}
        </MenuItem>
        <Divider />
        {THEMES.map((def) => {
          const Icon = modeIcon(def.mode);
          return (
            <MenuItem key={def.id} selected={preference === def.id} onClick={() => select(def.id)}>
              <ListItemIcon>
                <Icon fontSize="small" />
              </ListItemIcon>
              <ListItemText>{def.label}</ListItemText>
              {preference === def.id ? (
                <CheckIcon fontSize="small" sx={{ ml: 1.5, color: "primary.main" }} />
              ) : null}
            </MenuItem>
          );
        })}
      </Menu>
    </>
  );
}
