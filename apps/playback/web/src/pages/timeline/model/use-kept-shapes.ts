import { type ReactNode, type RefObject, useLayoutEffect } from "react";

interface KeptShapesOptions {
  floorRef: RefObject<HTMLElement | null>;
  /** 바닥에 그린 것이다. 바뀌면 새로 생긴 것도 되돌린다. */
  drawn: ReactNode;
  /** 바닥의 그림을 가로로 늘린 배수다. */
  scaleX: number;
}

/** 늘린 그림 안에서 `data-keep-shape`를 단 것만 제 폭으로 되돌린다. 행동이 수천 개인 날에 장면마다 다시 그리지 않게 DOM을 바로 고친다. */
export const useKeptShapes = ({
  floorRef,
  drawn,
  scaleX,
}: KeptShapesOptions): void => {
  useLayoutEffect(() => {
    if (!floorRef.current) return;

    const scale = scaleX === 1 ? "" : `${1 / scaleX} 1`;
    for (const shape of floorRef.current.querySelectorAll<HTMLElement>(
      "[data-keep-shape]",
    )) {
      shape.style.scale = scale;
    }
  }, [floorRef, drawn, scaleX]);
};
