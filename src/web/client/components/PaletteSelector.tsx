import CheckIcon from "@mui/icons-material/Check";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import IconButton from "@mui/material/IconButton";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import { useState } from "react";

import { PALETTES } from "../theme.js";
import type { PaletteId } from "../theme.js";
import { useThemePreference } from "./AppThemeProvider.js";

export function PaletteSelector() {
  const { paletteId, setPalette } = useThemePreference();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);

  const select = (value: PaletteId) => {
    setPalette(value);
    setAnchorEl(null);
  };

  return (
    <>
      <Tooltip title="Palette">
        <IconButton
          size="small"
          aria-label="Select palette"
          aria-haspopup="true"
          aria-expanded={open ? "true" : undefined}
          onClick={(event) => setAnchorEl(event.currentTarget)}
        >
          <PaletteOutlinedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Menu anchorEl={anchorEl} open={open} onClose={() => setAnchorEl(null)}>
        {PALETTES.map((family) => (
          <MenuItem
            key={family.id}
            selected={paletteId === family.id}
            onClick={() => select(family.id)}
          >
            <ListItemText>{family.label}</ListItemText>
            {paletteId === family.id ? (
              <CheckIcon fontSize="small" sx={{ ml: 1.5, color: "primary.main" }} />
            ) : null}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
