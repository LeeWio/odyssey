"use client";

import {
  Button,
  Description,
  Disclosure,
  Input,
  Label,
  ListBox,
  NumberField,
  Select,
  TextField,
} from "@heroui/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import {
  useLazyGetEntryWeatherQuery,
  useLazySearchEntryPlacesQuery,
} from "@/lib/features/entry-context/entry-context-api";
import {
  cityCode,
  moods,
  type EntryContextData,
  type PlaceResult,
} from "@/lib/features/entry-context/entry-context-contract";

const noMood = "NONE";

export function EntryContextFields({
  value,
  onChange,
  defaultExpanded = false,
  onWeatherPendingChange,
}: {
  value?: EntryContextData | null;
  onChange: (value: EntryContextData) => void;
  defaultExpanded?: boolean;
  onWeatherPendingChange?: (pending: boolean) => void;
}) {
  const t = useTranslations("EntryContext");
  const adcode = value?.place?.adcode;
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("");
  const [candidate, setCandidate] = useState<PlaceResult>();
  const [places, setPlaces] = useState<PlaceResult[]>();
  const [placeStatus, setPlaceStatus] = useState<"loading" | "unavailable" | undefined>();
  const [weatherStatus, setWeatherStatus] = useState<"loading" | "unavailable" | undefined>();
  const [searchPlaces] = useLazySearchEntryPlacesQuery();
  const [getWeather] = useLazyGetEntryWeatherQuery();
  const searchRequest = useRef<ReturnType<typeof searchPlaces> | null>(null);
  const weatherRequest = useRef<ReturnType<typeof getWeather> | null>(null);
  const current = useRef(value ?? {});
  const change = useRef(onChange);

  useEffect(() => {
    current.current = value ?? {};
    change.current = onChange;
  }, [value, onChange]);

  useEffect(
    () => () => {
      searchRequest.current?.abort();
      weatherRequest.current?.abort();
    },
    []
  );

  useEffect(() => {
    onWeatherPendingChange?.(weatherStatus === "loading");
    return () => onWeatherPendingChange?.(false);
  }, [onWeatherPendingChange, weatherStatus]);

  function update(patch: Partial<EntryContextData>) {
    const next = { ...current.current, ...patch };
    current.current = next;
    change.current(next);
  }

  function resetSearch() {
    searchRequest.current?.abort();
    searchRequest.current = null;
    setPlaces(undefined);
    setCandidate(undefined);
    setPlaceStatus(undefined);
  }

  async function search() {
    resetSearch();
    setPlaceStatus("loading");
    const request = searchPlaces({ query: query.trim(), region: region.trim() });
    searchRequest.current = request;
    const response = await request.unwrap().catch(() => undefined);
    if (searchRequest.current !== request) return;
    searchRequest.current = null;
    setPlaces(response?.available ? response.result : undefined);
    setPlaceStatus(response?.available ? undefined : "unavailable");
  }

  function cancelWeather() {
    weatherRequest.current?.abort();
    weatherRequest.current = null;
    setWeatherStatus(undefined);
  }

  async function fetchWeather(adcode: string) {
    cancelWeather();
    setWeatherStatus("loading");
    const request = getWeather(adcode);
    weatherRequest.current = request;
    const response = await request.unwrap().catch(() => undefined);
    if (weatherRequest.current !== request) return;
    weatherRequest.current = null;
    if (response?.available && response.result) {
      update({ weather: response.result });
      setWeatherStatus(undefined);
    } else {
      setWeatherStatus("unavailable");
    }
  }

  function choosePlace(place: EntryContextData["place"]) {
    resetSearch();
    cancelWeather();
    const manual = current.current.weather?.source === "MANUAL";
    update({ place, ...(manual ? {} : { weather: null }) });
    if (place?.adcode && !manual) void fetchWeather(place.adcode);
  }

  function chooseCandidate(precision: "CITY" | "VENUE") {
    if (!candidate) return;
    choosePlace({
      precision,
      label: (precision === "CITY" ? candidate.city : candidate.name).slice(0, 100),
      adcode: precision === "CITY" ? cityCode(candidate.adcode) : candidate.adcode,
    });
  }

  function editWeather(condition: string) {
    cancelWeather();
    update({
      weather: condition
        ? { condition, source: "MANUAL", temperatureC: current.current.weather?.temperatureC }
        : null,
    });
  }

  return (
    <Disclosure defaultExpanded={defaultExpanded}>
      <Disclosure.Heading>
        <Disclosure.Trigger className="flex w-full items-center justify-between">
          {t("heading")}
          <Disclosure.Indicator />
        </Disclosure.Trigger>
      </Disclosure.Heading>
      <Disclosure.Content>
        <div className="flex flex-col gap-4">
          <Select
            value={value?.mood ?? noMood}
            onChange={(key) => {
              const mood = moods.find((option) => option === key);
              update({ mood: mood ?? null });
            }}
          >
            <Label>{t("mood")}</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id={noMood}>{t("none")}</ListBox.Item>
                {moods.map((mood) => (
                  <ListBox.Item key={mood} id={mood}>
                    {t(mood)}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>

          <div className="flex flex-col gap-2">
            {value?.place && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Description>{t("selectedPlace", { place: value.place.label })}</Description>
                <Button size="sm" variant="tertiary" onPress={() => choosePlace(null)}>
                  {t("removePlace")}
                </Button>
              </div>
            )}
            <TextField
              value={query}
              onChange={(text) => {
                setQuery(text);
                resetSearch();
              }}
            >
              <Label>{t("place")}</Label>
              <Input maxLength={100} placeholder={t("placePlaceholder")} />
            </TextField>
            <TextField
              value={region}
              onChange={(text) => {
                setRegion(text);
                resetSearch();
              }}
            >
              <Label>{t("searchRegion")}</Label>
              <Input maxLength={40} placeholder={t("regionPlaceholder")} />
            </TextField>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                isDisabled={query.trim().length < 2}
                isPending={placeStatus === "loading"}
                onPress={() => void search()}
              >
                {t("findPlace")}
              </Button>
              <Button
                size="sm"
                variant="tertiary"
                isDisabled={!query.trim()}
                onPress={() => choosePlace({ precision: "VENUE", label: query.trim() })}
              >
                {t("useManualPlace")}
              </Button>
              <Button
                size="sm"
                variant="tertiary"
                isDisabled={!region.trim()}
                onPress={() => choosePlace({ precision: "CITY", label: region.trim() })}
              >
                {t("useManualCity")}
              </Button>
            </div>
            <div aria-live="polite">
              {placeStatus === "unavailable" && <Description>{t("placesUnavailable")}</Description>}
              {places?.length === 0 && <Description>{t("noPlaces")}</Description>}
            </div>
            {places && places.length > 0 && (
              <ListBox
                aria-label={t("placeResults")}
                selectionMode="single"
                selectedKeys={candidate ? [candidate.id] : []}
                onSelectionChange={(keys) => {
                  if (keys !== "all") setCandidate(places.find((place) => keys.has(place.id)));
                }}
              >
                {places.map((place) => (
                  <ListBox.Item id={place.id} key={place.id} textValue={place.name}>
                    <div className="flex min-w-0 flex-col">
                      <Label>{place.name}</Label>
                      <Description>
                        {[place.city, place.district, place.address].filter(Boolean).join(" · ")}
                      </Description>
                    </div>
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            )}
            {candidate && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onPress={() => chooseCandidate("VENUE")}>
                  {t("confirmVenue")}
                </Button>
                {candidate.city && (
                  <Button size="sm" variant="tertiary" onPress={() => chooseCandidate("CITY")}>
                    {t("confirmCity", { city: candidate.city })}
                  </Button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <TextField value={value?.weather?.condition ?? ""} onChange={editWeather}>
              <Label>{t("weather")}</Label>
              <Input maxLength={40} placeholder={t("weatherPlaceholder")} />
              {value?.weather?.source === "AMAP" && (
                <Description>{t("automaticWeather")}</Description>
              )}
            </TextField>
            {value?.weather?.condition.trim() && (
              <NumberField
                value={value.weather.temperatureC ?? NaN}
                minValue={-100}
                maxValue={80}
                onChange={(temperatureC) => {
                  const weather = current.current.weather;
                  if (!weather) return;
                  cancelWeather();
                  update({
                    weather: {
                      condition: weather.condition,
                      source: "MANUAL",
                      temperatureC: Number.isFinite(temperatureC) ? temperatureC : null,
                    },
                  });
                }}
              >
                <Label>{t("temperature")}</Label>
                <NumberField.Group>
                  <NumberField.Input />
                </NumberField.Group>
              </NumberField>
            )}
            <div className="flex flex-wrap gap-2">
              {adcode && (
                <Button
                  size="sm"
                  variant="secondary"
                  isPending={weatherStatus === "loading"}
                  onPress={() => void fetchWeather(adcode)}
                >
                  {t("refreshWeather")}
                </Button>
              )}
              {(value?.weather || weatherStatus === "loading") && (
                <Button size="sm" variant="tertiary" onPress={() => editWeather("")}>
                  {t("removeWeather")}
                </Button>
              )}
            </div>
            <div aria-live="polite">
              {weatherStatus === "unavailable" && (
                <Description>{t("weatherUnavailable")}</Description>
              )}
            </div>
          </div>
        </div>
      </Disclosure.Content>
    </Disclosure>
  );
}
