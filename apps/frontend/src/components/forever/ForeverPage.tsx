import { useLayoutEffect } from "react";
import { AppShell, Box, Container } from "@mantine/core";
import { Link } from "@tanstack/react-router";
import { pageClasses } from "@repo/ui";
import { GameSwitch } from "../layout/GameSwitch";
import { ForeverSearchForm } from "./ForeverSearchForm";
import classes from "./Forever.module.css";
import "./foreverTheme.css";

/**
 * The Forever section's chassis: the retail page background with a gold glow,
 * its own header (logo, Retail / Forever switch, optional search) and footer.
 * Everything sits in the default Container, the same width as the retail pages,
 * unless `wide`.
 * While mounted it puts data-game="forever" on <html>, which swaps Mantine's
 * accent and heading font for the Forever ones (foreverTheme.css).
 */
export const ForeverPage: React.FC<{
  children: React.ReactNode;
  /** Show the compact search in the header (character pages). */
  headerSearch?: boolean;
  /** Region the header search starts on. */
  region?: string;
  /** Wider than the retail pages, to fit the stats beside the gear. */
  wide?: boolean;
}> = ({ children, headerSearch, region, wide }) => {
  const size = wide ? 1168 : undefined;
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.game = "forever";
    return () => {
      delete root.dataset.game;
    };
  }, []);

  return (
    <>
      <div className={pageClasses.appBg} />
      <div className={classes.glow} />
      <AppShell header={{ height: 60 }} className={pageClasses.shell}>
        <AppShell.Header className={classes.header}>
          <Container h="100%" size={size}>
            <div className={classes.headerRow}>
              <Link to="/forever" className={classes.logo}>
                PugInspect
              </Link>
              <GameSwitch current="forever" />
              <div className={classes.spacer} />
              {headerSearch && (
                <Box visibleFrom="md">
                  <ForeverSearchForm variant="compact" defaultRegion={region} />
                </Box>
              )}
            </div>
          </Container>
        </AppShell.Header>
        <AppShell.Main pb="lg">
          <Container size={size}>{children}</Container>
          <footer className={classes.footer}>
            <Container size={size}>
              <div className={classes.footerRow}>
                <span>
                  Scores, parses and Mythic+ live on <Link to="/">the retail site</Link>.
                </span>
                <span className={classes.spacer} />
                <span>
                  Blizzard profile API · refreshed hourly · item levels via wago.tools · not affiliated with Blizzard Entertainment ·{" "}
                  <Link to="/privacy-policy">Privacy Policy</Link>
                </span>
              </div>
            </Container>
          </footer>
        </AppShell.Main>
      </AppShell>
    </>
  );
};
