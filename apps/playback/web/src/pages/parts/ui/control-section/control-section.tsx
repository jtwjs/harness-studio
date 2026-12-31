import { X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/shared/ui/button";
import { Chip } from "@/shared/ui/chip";
import { Disclosure } from "@/shared/ui/disclosure";
import { IconButton } from "@/shared/ui/icon-button";
import { Kbd } from "@/shared/ui/kbd";
import { LinkButton } from "@/shared/ui/link-button";
import { RetryButton } from "@/shared/ui/retry-button";
import { Switch } from "@/shared/ui/switch";

import { PartSample } from "../part-sample";
import { PartSection } from "../part-section";

export const ControlSection = () => {
  const [isChipOn, setIsChipOn] = useState(true);
  const [isOpen, setIsOpen] = useState(true);

  return (
    <PartSection
      title="누르는 것"
      note="왼쪽부터 보통 · 고름 · 꺼짐이다. 올림과 초점은 마우스와 Tab 키로 직접 해 본다"
    >
      <div className="flex flex-wrap gap-8">
        <PartSample name="Button · 주 단추">
          <div className="flex gap-2">
            <Button variant="primary">재시도</Button>
            <Button variant="primary" disabled>
              재시도
            </Button>
          </div>
        </PartSample>
        <PartSample name="Button · 보통 단추">
          <div className="flex gap-2">
            <Button>재시도</Button>
            <Button disabled>재시도</Button>
          </div>
        </PartSample>
        <PartSample name="IconButton">
          <div className="flex gap-2">
            <IconButton label="상세 닫기">
              <X />
            </IconButton>
            <IconButton label="상세 닫기" disabled>
              <X />
            </IconButton>
          </div>
        </PartSample>
        <PartSample name="LinkButton">
          <div className="flex gap-2">
            <LinkButton>이름 보기</LinkButton>
            <LinkButton disabled>이름 보기</LinkButton>
          </div>
        </PartSample>
        <PartSample name="RetryButton · 다시 시도와 받는 중">
          <div className="flex gap-2">
            <RetryButton isRetrying={false} onRetry={() => undefined} />
            <RetryButton isRetrying onRetry={() => undefined} />
            <RetryButton
              as={LinkButton}
              isRetrying={false}
              onRetry={() => undefined}
            />
            <RetryButton as={LinkButton} isRetrying onRetry={() => undefined} />
          </div>
        </PartSample>
        <PartSample name="Chip">
          <div className="flex gap-2">
            <Chip aria-pressed={false}>훅</Chip>
            <Chip
              aria-pressed={isChipOn}
              onClick={() => setIsChipOn(!isChipOn)}
            >
              문서 규칙
            </Chip>
            <Chip aria-pressed={false} disabled>
              훅
            </Chip>
          </div>
        </PartSample>
        <PartSample name="Switch">
          <div className="flex gap-2">
            <Switch aria-label="글자 키 쓰기" />
            <Switch aria-label="글자 키 쓰기" defaultChecked />
            <Switch aria-label="글자 키 쓰기" disabled />
          </div>
        </PartSample>
        <PartSample name="Kbd">
          <div className="flex gap-2">
            <Kbd>j</Kbd>
            <Kbd>↓</Kbd>
            <Kbd>Enter</Kbd>
          </div>
        </PartSample>
        <PartSample name="Disclosure" className="w-60">
          <Disclosure aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
            읽은 폴더 3개
          </Disclosure>
          <Disclosure aria-expanded={false} disabled>
            읽은 폴더 3개
          </Disclosure>
        </PartSample>
      </div>
    </PartSection>
  );
};
