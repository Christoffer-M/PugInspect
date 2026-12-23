import { useEffect } from "react";
import { Center, Loader } from "@mantine/core";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ForeverPage } from "../components/forever/ForeverPage";
import { ForeverIdentity } from "../components/forever/ForeverIdentity";
import { ReadinessPanel } from "../components/forever/ReadinessPanel";
import { ForeverGearGrid } from "../components/forever/ForeverGearGrid";
import { BuildPanel, ProfessionsPanel, RaidsPanel } from "../components/forever/ForeverSidePanels";
import { ForeverNotFound } from "../components/forever/ForeverNotFound";
import { foreverRobots } from "../components/forever/foreverRobots";
import { displayFromSlug, foreverSlug } from "../components/forever/foreverName";
import { useForeverCharacterQuery } from "../queries/forever-character";
import { useForeverHistory } from "../hooks/useForeverHistory";
import classes from "../components/forever/Forever.module.css";

/** Regions the backend serves. The search offers EU and US (the verified
 *  ones), but a KR or TW link still works. */
const REGIONS = new Set(["eu", "us", "kr", "tw"]);

export const Route = createFileRoute("/forever/$region/$name")({
  component: ForeverCharacterPage,
  head: ({ params }) => ({
    meta: [
      { title: `${displayFromSlug(foreverSlug(params.name) ?? params.name)} · Forever | PugInspect` },
      ...foreverRobots,
    ],
  }),
});

function ForeverCharacterPage() {
  const { region: rawRegion, name: rawName } = Route.useParams();
  const navigate = useNavigate();
  const region = rawRegion.toLowerCase();
  const slug = foreverSlug(rawName);
  const valid = REGIONS.has(region) && slug !== null;

  // Hand-typed URLs ("/forever/EU/Rhenna Thornvale") render too; swap in the
  // canonical form so the title, history and armory link agree.
  useEffect(() => {
    if (valid && (region !== rawRegion || slug !== rawName)) {
      navigate({ to: "/forever/$region/$name", params: { region, name: slug }, replace: true });
    }
  }, [valid, region, rawRegion, slug, rawName]);

  if (!valid) {
    return (
      <ForeverPage headerSearch>
        <div className={classes.page}>
          <ForeverNotFound displayName={displayFromSlug(rawName)} region={rawRegion} />
        </div>
      </ForeverPage>
    );
  }
  return <ForeverCharacter region={region} slug={slug} />;
}

function ForeverCharacter({ region, slug }: { region: string; slug: string }) {
  const { data: character, isPending, isError } = useForeverCharacterQuery({ region, slug });

  const { add } = useForeverHistory();
  useEffect(() => {
    if (!character) return;
    add({
      region,
      slug: character.slug,
      displayName: `${character.name} ${character.surname}`,
      class: character.class ?? undefined,
      gaps: character.readiness.gaps,
    });
  }, [character?.slug, character?.fetchedAt]);

  return (
    <ForeverPage headerSearch region={region}>
      <div className={classes.page}>
        {isPending ? (
          <Center py={80}>
            <Loader color="accent" aria-label="Loading character" />
          </Center>
        ) : isError ? (
          <section className={classes.notFound}>
            <h1 className={classes.sectionTitle} style={{ fontSize: 24 }}>
              Blizzard didn't answer
            </h1>
            <p className={classes.fine}>
              The Forever profile API failed and we have no copy of {displayFromSlug(slug)} to show. Try again in a
              minute.
            </p>
          </section>
        ) : !character ? (
          <ForeverNotFound displayName={displayFromSlug(slug)} region={region} />
        ) : (
          <>
            <ForeverIdentity character={character} />
            <ReadinessPanel checks={character.readiness.checks} />
            <div className={classes.columns}>
              <ForeverGearGrid gear={character.gear} />
              <aside className={classes.rail}>
                <BuildPanel build={character.build} armoryUrl={character.armoryUrl} />
                <ProfessionsPanel professions={character.professions} />
                <RaidsPanel raids={character.raids} />
              </aside>
            </div>
            <p className={classes.pageNote}>
              Forever characters are served from Blizzard's profile API alone. No Mythic+ rating, no Raider.IO score,
              no realm — the three things the retail pages are built around.
            </p>
          </>
        )}
      </div>
    </ForeverPage>
  );
}
