/** jsdom에는 `EventSource`가 없다. 서버가 보낼 것을 테스트가 대신 보낸다. */
export class FakeEventSource extends EventTarget {
  static opened: FakeEventSource[] = [];

  /** 아직 닫지 않은 것이다. */
  static get live() {
    return FakeEventSource.opened.filter(({ readyState }) => readyState !== 2);
  }

  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSED = 2;
  readyState = 0;

  constructor(readonly url: string) {
    super();
    FakeEventSource.opened.push(this);
  }

  close() {
    this.readyState = 2;
  }

  connect() {
    this.readyState = 1;
    this.dispatchEvent(new Event("open"));
  }

  /** 끊겨서 브라우저가 다시 잇는 중이다. */
  drop() {
    this.readyState = 0;
    this.dispatchEvent(new Event("error"));
  }

  /** 서버가 오류로 답해 브라우저가 다시 잇지 않는다. */
  refuse() {
    this.readyState = 2;
    this.dispatchEvent(new Event("error"));
  }

  send(data: string) {
    this.dispatchEvent(new MessageEvent("change", { data }));
  }
}
