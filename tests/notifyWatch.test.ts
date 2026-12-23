import { FormStore } from '../src/hooks/useForm';
import WatcherCenter from '../src/hooks/useNotifyWatch';

describe('watch notification batches', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('does not send old paths to a watcher registered after a batch', () => {
    const center = new WatcherCenter(new FormStore(() => {}));
    center.notify([['old']]);
    jest.runAllTimers();

    const watch = jest.fn();
    center.register(watch);
    center.notify([['current']]);
    jest.runAllTimers();
    expect(watch.mock.calls[0][2]).toEqual([['current']]);
  });

  it('keeps a change made by a watcher in the next batch', () => {
    const center = new WatcherCenter(new FormStore(() => {}));
    const first = jest.fn().mockImplementationOnce(() => center.notify([['next']]));
    const second = jest.fn();
    center.register(first);
    center.register(second);

    center.notify([['initial']]);
    center.notify([['initial'], ['other']]);
    jest.runAllTimers();

    for (const watch of [first, second]) {
      expect(watch.mock.calls.map(call => call[2])).toEqual([[['initial'], ['other']], [['next']]]);
    }
  });
});
