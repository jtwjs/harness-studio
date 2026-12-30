import {
  type ReactNode,
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
} from "react";

/** 수천 개의 색을 한 번에 바꾸면 화면이 멈칫한다. 지나가는 네모마다 바꾸지 않는다. */
const HOVER_REST_MS = 60;

interface LitWorkOptions {
  floorRef: RefObject<HTMLElement | null>;
  /** 바닥에 그린 것이다. 바뀌면 새로 생긴 것에도 단다. */
  drawn: ReactNode;
  /** 「모든 작업」일 때만 켠다. */
  isOn: boolean;
  /** 키로 다루는 행동의 작업이다. 키로 다루지 않으면 `null`이다. */
  focusedWork: string | null;
}

/** 올리거나 초점을 둔 작업이 아닌 것에 `data-faded`를 단다. 행동이 수천 개인 날에 올림마다 다시 그리지 않게 DOM을 바로 고친다. */
export const useLitWork = ({
  floorRef,
  drawn,
  isOn,
  focusedWork,
}: LitWorkOptions) => {
  const hoveredRef = useRef<string | null>(null);
  const litRef = useRef<string | null>(null);

  const light = useEffectEvent(() => {
    const lit = isOn ? (hoveredRef.current ?? focusedWork) : null;
    if (!floorRef.current || (lit === null && litRef.current === null)) return;

    litRef.current = lit;
    for (const mark of floorRef.current.querySelectorAll<
      HTMLElement | SVGElement
    >("[data-work]")) {
      mark.toggleAttribute(
        "data-faded",
        lit !== null && mark.dataset.work !== lit,
      );
    }
  });

  useEffect(() => {
    light();
  }, [drawn, isOn, focusedWork]);

  useEffect(() => {
    const floor = floorRef.current;
    if (!floor) return;

    let restTimer: ReturnType<typeof setTimeout> | undefined;
    const hover = (work: string | null) => {
      if (work === hoveredRef.current) return;

      hoveredRef.current = work;
      clearTimeout(restTimer);
      restTimer = setTimeout(() => light(), HOVER_REST_MS);
    };
    const onOver = ({ target }: Event) => {
      const mark =
        target instanceof Element
          ? target.closest<HTMLElement>("[data-work]")
          : null;
      hover(mark?.dataset.work ?? null);
    };
    const onLeave = () => hover(null);
    floor.addEventListener("pointerover", onOver);
    floor.addEventListener("pointerleave", onLeave);

    return () => {
      clearTimeout(restTimer);
      floor.removeEventListener("pointerover", onOver);
      floor.removeEventListener("pointerleave", onLeave);
    };
  }, [floorRef]);
};
