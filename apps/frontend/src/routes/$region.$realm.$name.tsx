import { Container, Stack, Group, Grid, SegmentedControl } from "@mantine/core";
import {
  createFileRoute,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { CharacterHeader } from "../components/character/CharacterHeader";
import { RaidLogsTable } from "../components/logs/RaidLogsTable";
import { MythicPlusLogsTable } from "../components/logs/MythicPlusLogsTable";
import { Page } from "../components/layout/Page";
import { useCharacterInfoQuery } from "../queries/character-info";
import { useCharacterProgressionQuery, useCharacterRecentRunsQuery } from "../queries/character-progression";
import { useCharacterGearQuery } from "../queries/character-gear";
import { GearSection } from "../components/gear/GearSection";
import { Difficulty, Metric, RoleType } from "../graphql/graphql";
import { useCharacterRaidLogs } from "../queries/character-raid-logs";
import { useCharacterMythicPlusLogs } from "../queries/character-mythicplus-logs";
import { useZonePartitions } from "../queries/zone-partitions";
import { RaidProgression } from "../components/logs/RaidProgression";
import { BestMythicPlusRunsTable } from "../components/mythic-plus/BestMythicPlusRunsTable";
import { RecentMythicPlusRunsTable } from "../components/mythic-plus/RecentMythicPlusRunsTable";
import { getZoneIdForRaid, DEFAULT_RAID, RAIDS } from "../data/raidZones";
import { DEFAULT_MYTHIC_PLUS_SEASON, getMythicPlusZoneId, MYTHIC_PLUS_SEASONS } from "../data/mythicPlusSeasons";
import { useSearchHistory } from "../hooks/useSearchHistory";
import { ExternalLinkIcon } from "@repo/ui";
import { normalizeRealm } from "../util/util";
import RaiderIoIcon from "../assets/raiderio-icon.svg";
import WarcraftLogsIcon from "../assets/warcraftlogs-icon.png";

export type LogsView = "raid" | "mythicplus";

const MP_METRICS = new Set<Metric>([Metric.PointsAndDamage, Metric.PointsAndHealing]);

export type CharacterQueryParams = {
  roleType: RoleType;
  metric?: Metric;
  difficulty?: Difficulty;
  bracket?: boolean;
  raid?: string;
  partition?: number | "all";
  logsView?: LogsView;
  mpSeason?: string;
};

export const Route = createFileRoute("/$region/$realm/$name")({
  component: CharacterPage,
  // Title only: /meta injects description and canonical for crawlers (and 301s
  // non-canonical paths), and HeadContent never dedupes against the served head.
  head: ({ params }) => ({
    meta: [{ title: `${params.name}-${params.realm} | PugInspect` }],
  }),
  validateSearch: (search: Record<string, unknown>): CharacterQueryParams => {
    const parsePartition = (value: unknown): CharacterQueryParams["partition"] => {
      if (value === "all") return "all";
      if (value == null) return undefined;

      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
    };

    return {
      roleType: (search.roleType as RoleType) || RoleType.Any,
      metric: search.metric as Metric | undefined,
      difficulty: search.difficulty as Difficulty | undefined,
      bracket: search.bracket === true || false,
      // Same localStorage fallback as logsView — remember the raid across
      // character navigations; unknown slugs fall back to the default.
      raid: [search.raid, localStorage.getItem("raid")].find(
        (r): r is string => typeof r === "string" && r in RAIDS,
      ),
      partition: search.partition !== undefined
        ? parsePartition(search.partition) ?? "all"
        : "all",
      logsView: (search.logsView === "mythicplus" ? "mythicplus"
        : search.logsView === "raid" ? "raid"
        : (localStorage.getItem("logsView") as LogsView | null) ?? "raid") as LogsView,
      // Unknown slugs (e.g. bookmarks from a past season) fall back to the
      // default instead of rendering an empty season Select.
      mpSeason:
        typeof search.mpSeason === "string" && search.mpSeason in MYTHIC_PLUS_SEASONS
          ? search.mpSeason
          : DEFAULT_MYTHIC_PLUS_SEASON,
    };
  },
});

function CharacterPage() {
  const { region, name, realm } = useParams({ from: Route.id });

  const {
    roleType: searchRoleType,
    metric: searchMetric,
    difficulty: searchDifficulty,
    bracket: searchBracket,
    raid: searchRaid,
    partition: searchPartition,
    logsView: searchLogsView,
    mpSeason: searchMpSeason,
  } = useSearch({ from: Route.id });

  const navigate = useNavigate({ from: Route.id });

  const isMythicPlusView = searchLogsView === "mythicplus";

  // Blizzard — character identity, cached 24 h
  const {
    data: characterInfo,
    isFetching: isFetchingInfo,
    isError,
  } = useCharacterInfoQuery({ name, realm, region });

  // Blizzard — M+ rating, best runs, raid progression, cached 15 min
  const { data: progression, isFetching: isFetchingProgression } =
    useCharacterProgressionQuery({ name, realm, region });

  // RaiderIO — recent runs only (Blizzard has no run history), cached 15 min.
  // Its own query so the slow upstream never holds up the header.
  const { data: recentRuns, isFetching: isFetchingRecentRuns } =
    useCharacterRecentRunsQuery({ name, realm, region });

  // Blizzard — equipped gear, cached 1 h
  const {
    data: gearData,
    isFetching: isFetchingGear,
    isError: isGearError,
  } = useCharacterGearQuery({ name, realm, region });

  // Raid logs setup
  const raidZoneId = searchRaid
    ? getZoneIdForRaid(searchRaid)
    : RAIDS[DEFAULT_RAID]?.zoneId;
  const { data: raidPartitions } = useZonePartitions(raidZoneId);
  const effectiveRaidPartition =
    raidPartitions?.length === 1
      ? undefined
      : searchPartition === "all"
        ? undefined
        : searchPartition;

  const { data: raidLogsData, isFetching: isFetchingRaidLogs } = useCharacterRaidLogs({
    name,
    realm,
    region,
    role: searchRoleType,
    metric: searchMetric,
    difficulty: searchDifficulty,
    byBracket: searchBracket,
    zoneId: raidZoneId,
    partition: effectiveRaidPartition,
    // No zone → WarcraftLogs answers with its own default zone, which would
    // render the current tier's parses under the selected raid's name.
    enabled: !isMythicPlusView && raidZoneId !== undefined,
  });

  // placeholderData keeps the last raid's parses while a query is disabled, so
  // drop them outright rather than show them under a raid they aren't from.
  const raidLogs = raidZoneId === undefined ? undefined : raidLogsData;

  // The header's BEST PARSE is a headline stat for the current tier, like the
  // RAID PROG beside it — it must not follow the raid dropdown. Same args as
  // the table's query but the tier's zone, so the two share one cache entry
  // (and one request) whenever the selected raid lives in that zone, which
  // every current-tier raid does. A partition id belongs to its own zone, so
  // it only carries over when the zones are the same one.
  const tierZoneId = RAIDS[DEFAULT_RAID]?.zoneId;
  const { data: tierLogsData, isFetching: isFetchingTierLogs } = useCharacterRaidLogs({
    name,
    realm,
    region,
    role: searchRoleType,
    metric: searchMetric,
    difficulty: searchDifficulty,
    byBracket: searchBracket,
    zoneId: tierZoneId,
    partition: tierZoneId === raidZoneId ? effectiveRaidPartition : undefined,
    enabled: !isMythicPlusView && tierZoneId !== undefined,
  });
  const tierBestParse = tierLogsData?.bestPerformanceAverage;

  // Mythic+ logs setup
  const mpSeasonSlug = searchMpSeason ?? DEFAULT_MYTHIC_PLUS_SEASON;
  const mpZoneId = getMythicPlusZoneId(mpSeasonSlug) ?? MYTHIC_PLUS_SEASONS[DEFAULT_MYTHIC_PLUS_SEASON]!.zoneId;
  const { data: mpPartitions } = useZonePartitions(mpZoneId);
  const effectiveMpPartition =
    mpPartitions?.length === 1
      ? undefined
      : searchPartition === "all"
        ? undefined
        : searchPartition;

  const effectiveMpMetric = MP_METRICS.has(searchMetric as Metric)
    ? (searchMetric as Metric)
    : Metric.PointsAndDamage;

  const { data: mpLogsData, isFetching: isFetchingMpLogs } = useCharacterMythicPlusLogs({
    name,
    realm,
    region,
    metric: effectiveMpMetric,
    zoneId: mpZoneId,
    partition: effectiveMpPartition,
    enabled: isMythicPlusView,
  });

  // Old or hand-typed URLs ("tarrenmill", "EU/…/Bob") still render, since the
  // backend resolves the realm, but the title and outbound links are built
  // from the URL. Swap it for the canonical form so they agree. In-app links
  // already use realmSlug, so this is the fallback.
  // ponytail: the other queries refetch once under the new key; the backend
  // serves them from its own cache, so it's one extra round trip on old URLs.
  const realmSlug = characterInfo?.realmSlug;
  useEffect(() => {
    if (!realmSlug) return;
    const canonical = { region: region.toLowerCase(), realm: realmSlug, name: name.toLowerCase() };
    if (canonical.region !== region || canonical.realm !== realm || canonical.name !== name) {
      navigate({ params: canonical, search: (prev) => prev, replace: true });
    }
  }, [realmSlug, region, realm, name]);

  const { add: addToHistory } = useSearchHistory();
  useEffect(() => {
    if (!characterInfo) return;
    addToHistory({
      name: name.toLowerCase(),
      // display name from the API ("Aggra (Português)") for the label; links use realmSlug
      realm: characterInfo.realm || realm,
      realmSlug: characterInfo.realmSlug,
      region: region.toLowerCase(),
      class: characterInfo.class ?? undefined,
    });
  }, [characterInfo?.class, name, realm, region]);

  const handleRaidChange = (raid: string | null) => {
    if (raid) localStorage.setItem("raid", raid);
    else localStorage.removeItem("raid");
    navigate({
      search: (prev) => ({
        ...prev,
        raid: raid ?? undefined,
        partition: undefined,
      }),
      resetScroll: false,
    });
  };

  return (
    <Page>
      <Container>
        <Stack mt="md" gap="lg">
          <Group justify="flex-end" w="100%">
            <Group gap="xs">
              <ExternalLinkIcon
                href={`https://raider.io/characters/${region}/${normalizeRealm(realm)}/${name}`}
                icon={RaiderIoIcon}
                label="View on Raider.IO"
                size={28}
              />
              <ExternalLinkIcon
                href={`https://www.warcraftlogs.com/character/${region}/${normalizeRealm(realm)}/${name}`}
                icon={WarcraftLogsIcon}
                label="View on WarcraftLogs"
                size={28}
              />
            </Group>
          </Group>

          <Stack gap="lg" w="100%">
            <CharacterHeader
              name={name}
              characterInfo={characterInfo}
              mythicPlus={progression?.mythicPlus}
              raidProgression={progression?.raidProgression}
              recentRuns={recentRuns}
              isLoadingInfo={isFetchingInfo}
              isLoadingProgression={isFetchingProgression}
              isError={isError}
              bestParseAverage={
                (isMythicPlusView ? mpLogsData?.bestPerformanceAverage : tierBestParse) ?? null
              }
              bestParseSource={isMythicPlusView ? "M+" : "Raid"}
              isLoadingBestParse={isMythicPlusView ? isFetchingMpLogs : isFetchingTierLogs}
            />
            <GearSection
              gear={gearData}
              equippedItemLevel={characterInfo?.equippedItemLevel}
              level={characterInfo?.level}
              isLoading={isFetchingGear}
              isLoadingInfo={isFetchingInfo}
              isError={isGearError}
            />
            <Stack w="100%" gap="xs">
              <SegmentedControl
                data={[
                  { label: "Raid", value: "raid" },
                  { label: "Mythic+", value: "mythicplus" },
                ]}
                value={searchLogsView ?? "raid"}
                onChange={(value) => {
                  const view = value as LogsView;
                  localStorage.setItem("logsView", view);
                  navigate({
                    search: (prev) => ({
                      ...prev,
                      logsView: view,
                      metric: undefined,
                      partition: undefined,
                      ...(view === "mythicplus" && { difficulty: undefined, bracket: undefined }),
                    }),
                    resetScroll: false,
                  });
                }}
              />
              {!isMythicPlusView && (
                <RaidProgression
                  raidData={progression?.raidProgression ?? []}
                  isLoading={isFetchingProgression}
                  selectedRaid={searchRaid ?? DEFAULT_RAID ?? null}
                  onRaidChange={handleRaidChange}
                />
              )}
              {isMythicPlusView ? (
                <MythicPlusLogsTable
                  logs={mpLogsData}
                  isFetching={isFetchingMpLogs}
                  class={characterInfo?.class}
                  zoneId={mpZoneId}
                />
              ) : (
                <RaidLogsTable
                  logs={raidLogs}
                  isFetching={isFetchingRaidLogs}
                  class={characterInfo?.class}
                  zoneId={raidZoneId}
                />
              )}
            </Stack>
            <Grid w="100%">
              <Grid.Col span={{ sm: 12, md: 6 }}>
                <BestMythicPlusRunsTable
                  isFetching={isFetchingProgression}
                  characterRuns={progression?.mythicPlus?.currentSeason?.bestRuns ?? []}
                  characterClass={characterInfo?.class}
                />
              </Grid.Col>
              <Grid.Col span={{ sm: 12, md: 6 }}>
                <RecentMythicPlusRunsTable
                  isFetching={isFetchingRecentRuns}
                  characterRuns={recentRuns ?? []}
                  characterClass={characterInfo?.class}
                />
              </Grid.Col>
            </Grid>
          </Stack>
        </Stack>
      </Container>
    </Page>
  );
}
