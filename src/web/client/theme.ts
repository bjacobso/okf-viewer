import { createTheme } from "@mui/material/styles";

export const explorerTheme = createTheme({
  palette: {
    mode: "light",
    background: {
      default: "#f7f7f4",
      paper: "#ffffff"
    },
    primary: {
      main: "#236c58"
    },
    text: {
      primary: "#22251f",
      secondary: "#66705f"
    },
    divider: "#d9ddd3",
    warning: {
      main: "#8a5a10",
      light: "#fff2d8"
    },
    error: {
      main: "#a33a32",
      light: "#fde5e2"
    }
  },
  shape: {
    borderRadius: 6
  },
  typography: {
    fontFamily:
      'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h1: { fontSize: 24, fontWeight: 750 },
    h2: { fontSize: 22, fontWeight: 750 },
    h3: { fontSize: 18, fontWeight: 750 },
    button: { textTransform: "none", fontWeight: 700 }
  },
  components: {
    MuiButton: {
      defaultProps: {
        size: "small"
      }
    },
    MuiTextField: {
      defaultProps: {
        size: "small"
      }
    },
    MuiSelect: {
      defaultProps: {
        size: "small"
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none"
        }
      }
    }
  }
});

