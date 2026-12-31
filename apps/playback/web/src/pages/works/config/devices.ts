import { NO_COUNT_WORDS } from "@/entities/day";

/** 막대에 쌓는 장치다. 화면에 적는 차례다. */
export const DEVICES = ["hook", "rule"] as const;

export type Device = (typeof DEVICES)[number];

export const NO_RECORD = NO_COUNT_WORDS["no-record"];
