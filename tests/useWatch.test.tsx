import React, { useRef, useState } from 'react';
import { render, fireEvent, act } from '@testing-library/react';
import type { FormInstance } from '../src';
import { List } from '../src';
import Form, { Field } from '../src';
import { waitFakeTime } from './common/timeout';
import { Input } from './common/InfoField';
import { stringify } from '../src/hooks/useWatch';
import { changeValue } from './common';

type IsAny<T> = 0 extends 1 & T ? true : false;
type Equal<X, Y> =
  (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
type Expect<T extends true> = T;

describe('useWatch', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('field initialValue', async () => {
    const Demo: React.FC = () => {
      const [form] = Form.useForm();
      const nameValue = Form.useWatch<string>('name', form);
      return (
        <div>
          <Form form={form}>
            <Field name="name" initialValue="bamboo">
              <Input />
            </Field>
          </Form>
          <div className="values">{nameValue}</div>
        </div>
      );
    };

    const { container } = render(<Demo />);
    await waitFakeTime();
    expect(container.querySelector<HTMLDivElement>('.values')?.textContent).toEqual('bamboo');
  });

  it('form initialValue', async () => {
    const Demo: React.FC = () => {
      const [form] = Form.useForm();
      const nameValue = Form.useWatch<string>(['name'], form);
      return (
        <div>
          <Form form={form} initialValues={{ name: 'bamboo', other: 'other' }}>
            <Field name="name">
              <Input />
            </Field>
          </Form>
          <div className="values">{nameValue}</div>
        </div>
      );
    };

    const { container } = render(<Demo />);
    await waitFakeTime();
    expect(container.querySelector<HTMLDivElement>('.values')?.textContent).toEqual('bamboo');
  });

  it('keeps the last notification when a batch restores the rendered value', async () => {
    const formRef = React.createRef<FormInstance>();
    const Demo = () => {
      const [form] = Form.useForm();
      const name = Form.useWatch('name', { form, preserve: true });
      return (
        <Form ref={formRef} form={form} initialValues={{ name: 'first' }}>
          <output>{name}</output>
        </Form>
      );
    };

    const { container } = render(<Demo />);
    await waitFakeTime();
    const output = container.querySelector('output');
    expect(output.textContent).toBe('first');

    // Deliver two watch notifications before React commits the first update.
    act(() => {
      formRef.current.setFieldValue('name', 'second');
      jest.advanceTimersByTime(11);
      formRef.current.setFieldValue('name', 'first');
      jest.advanceTimersByTime(11);
    });

    expect(formRef.current.getFieldValue('name')).toBe('first');
    expect(output.textContent).toBe('first');
  });

  it('does not render again for an equal notification after a change', async () => {
    const formRef = React.createRef<FormInstance>();
    const renderSpy = jest.fn();
    const Demo = () => {
      const [form] = Form.useForm();
      const name = Form.useWatch('name', { form, preserve: true });
      renderSpy(name);
      return <Form ref={formRef} form={form} />;
    };

    render(<Demo />);
    await waitFakeTime();
    formRef.current.setFieldValue('name', 'first');
    await waitFakeTime();
    expect(renderSpy).toHaveBeenLastCalledWith('first');
    renderSpy.mockClear();

    formRef.current.setFieldValue('other', 'unrelated');
    await waitFakeTime();
    expect(renderSpy).not.toHaveBeenCalled();
  });

  it('change value with form api', async () => {
    const staticForm = React.createRef<FormInstance>();
    const Demo: React.FC = () => {
      const [form] = Form.useForm();
      const nameValue = Form.useWatch<string>(['name'], form);
      return (
        <div>
          <Form form={form} ref={staticForm}>
            <Field name="name">
              <Input />
            </Field>
          </Form>
          <div className="values">{nameValue}</div>
        </div>
      );
    };

    const { container } = render(<Demo />);
    await waitFakeTime();

    await act(async () => {
      staticForm.current?.setFields([{ name: 'name', value: 'little' }]);
    });
    await waitFakeTime();
    expect(container.querySelector<HTMLDivElement>('.values').textContent)?.toEqual('little');

    await act(async () => {
      staticForm.current?.setFieldsValue({ name: 'light' });
    });
    await waitFakeTime();
    expect(container.querySelector<HTMLDivElement>('.values').textContent)?.toEqual('light');

    await act(async () => {
      staticForm.current?.resetFields();
    });
    await waitFakeTime();
    expect(container.querySelector<HTMLDivElement>('.values').textContent)?.toEqual('');
  });

  describe('unmount', () => {
    it('basic', async () => {
      const Demo: React.FC<{ visible?: boolean }> = ({ visible }) => {
        const [form] = Form.useForm();
        const nameValue = Form.useWatch<string>(['name'], form);
        return (
          <div>
            <Form form={form} initialValues={{ name: 'bamboo' }}>
              {visible && (
                <Field name="name">
                  <Input />
                </Field>
              )}
            </Form>
            <div className="values">{nameValue}</div>
          </div>
        );
      };

      const { container, rerender } = render(<Demo visible />);
      await waitFakeTime();

      expect(container.querySelector<HTMLDivElement>('.values')?.textContent).toEqual('bamboo');

      rerender(<Demo visible={false} />);
      await waitFakeTime();
      expect(container.querySelector<HTMLDivElement>('.values')?.textContent).toEqual('');

      rerender(<Demo visible />);
      await waitFakeTime();
      expect(container.querySelector<HTMLDivElement>('.values')?.textContent).toEqual('bamboo');
    });

    it('nest children component', async () => {
      const DemoWatch: React.FC = () => {
        Form.useWatch(['name']);
        return (
          <Field name="name">
            <Input />
          </Field>
        );
      };

      const Demo: React.FC<{ visible?: boolean }> = ({ visible }) => {
        const [form] = Form.useForm();
        const nameValue = Form.useWatch<string>(['name'], form);

        return (
          <div>
            <Form form={form} initialValues={{ name: 'bamboo' }}>
              {visible && <DemoWatch />}
            </Form>
            <div className="values">{nameValue}</div>
          </div>
        );
      };

      const { container, rerender } = render(<Demo visible />);
      await waitFakeTime();
      expect(container.querySelector<HTMLDivElement>('.values')?.textContent).toEqual('bamboo');

      rerender(<Demo visible={false} />);
      await waitFakeTime();
      expect(container.querySelector<HTMLDivElement>('.values')?.textContent).toEqual('');

      rerender(<Demo visible />);
      await waitFakeTime();
      expect(container.querySelector<HTMLDivElement>('.values')?.textContent).toEqual('bamboo');
    });
  });

  it('list', async () => {
    const Demo: React.FC = () => {
      const [form] = Form.useForm();
      const users = Form.useWatch<string[]>(['users'], form) || [];
      return (
        <Form form={form} style={{ border: '1px solid red', padding: 15 }}>
          <div className="values">{JSON.stringify(users)}</div>
          <List name="users" initialValue={['bamboo', 'light']}>
            {(fields, { remove }) => {
              return (
                <div>
                  {fields.map((field, index) => (
                    <Field {...field} key={field.key} rules={[{ required: true }]}>
                      {control => (
                        <div>
                          <Input {...control} />
                          <a className="remove" onClick={() => remove(index)} />
                        </div>
                      )}
                    </Field>
                  ))}
                </div>
              );
            }}
          </List>
        </Form>
      );
    };

    const { container } = render(<Demo />);
    await waitFakeTime();

    expect(container.querySelector<HTMLDivElement>('.values')?.textContent).toEqual(
      JSON.stringify(['bamboo', 'light']),
    );
    fireEvent.click(container.querySelector<HTMLAnchorElement>('.remove'));
    await waitFakeTime();

    expect(container.querySelector<HTMLDivElement>('.values')?.textContent).toEqual(
      JSON.stringify(['light']),
    );
  });

  it('warning if not provide form', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const Demo: React.FC = () => {
      Form.useWatch([]);
      return null;
    };

    render(<Demo />);

    expect(errorSpy).toHaveBeenCalledWith(
      'Warning: useWatch requires a form instance since it can not auto detect from context.',
    );
    errorSpy.mockRestore();
  });

  it('no more render time', async () => {
    let renderTime = 0;

    const Demo: React.FC = () => {
      const [form] = Form.useForm();
      const name = Form.useWatch<string>('name', form);

      renderTime += 1;

      return (
        <Form form={form}>
          <Field name="name">
            <Input />
          </Field>
          <Field name="age">
            <Input />
          </Field>
          <div className="value">{name}</div>
        </Form>
      );
    };

    const { container } = render(<Demo />);
    expect(renderTime).toEqual(1);

    const input = container.querySelectorAll<HTMLInputElement>('input');

    await changeValue(input[0], 'bamboo');
    expect(renderTime).toEqual(2);

    await changeValue(input[1], '123');
    expect(renderTime).toEqual(2);

    await changeValue(input[1], '123456');
    expect(renderTime).toEqual(2);
  });

  it('typescript', () => {
    type FieldType = {
      main?: string;
      name?: string;
      age?: number;
      gender?: boolean;
      demo?: string;
      demo2?: string;
      id?: number;
      value3: string;
      path1?: { path2?: number };
      deep?: { path1?: { path2?: { path3?: { path4?: string } } } };
      demo1?: { demo2?: { demo3?: { demo4?: string } } };
    };

    const Demo: React.FC = () => {
      const [form] = Form.useForm<FieldType>();
      const values = Form.useWatch([], form);
      const main = Form.useWatch('main', form);
      const age = Form.useWatch(['age'], form);
      const demo1 = Form.useWatch(['demo1'], form);
      const demo2 = Form.useWatch(['demo1', 'demo2'], form);
      const demo3 = Form.useWatch(['demo1', 'demo2', 'demo3'], form);
      const demo4 = Form.useWatch(['demo1', 'demo2', 'demo3', 'demo4'], form);
      const value3 = Form.useWatch('value3', form);
      const pathValue = Form.useWatch(['path1', 'path2'], form);
      const deepValue = Form.useWatch(['deep', 'path1', 'path2', 'path3', 'path4'], form);
      const dynamicValue = Form.useWatch<string>(['dynamic', 'path'], form);
      const demo = Form.useWatch<string>(['demo']);
      const typeCheck: [
        Expect<Equal<IsAny<typeof value3>, false>>,
        Expect<Equal<typeof value3, string>>,
        Expect<Equal<typeof pathValue, number | undefined>>,
        Expect<Equal<typeof deepValue, string | undefined>>,
        Expect<Equal<typeof dynamicValue, string>>,
      ] = [true, true, true, true, true];

      // @ts-expect-error not a field of FieldType
      Form.useWatch('unknown', form);
      // @ts-expect-error not a nested field of FieldType
      Form.useWatch(['path1', 'unknown'], form);

      const values2 = Form.useWatch(
        _values => ({ newName: _values.name, newAge: _values.age }),
        form,
      );

      const values3 = Form.useWatch<FieldType, { newName?: string }>(_values => ({
        newName: _values.name,
      }));

      return (
        <>
          {JSON.stringify({
            values,
            main,
            age,
            demo1,
            demo2,
            demo3,
            demo4,
            value3,
            pathValue,
            deepValue,
            dynamicValue,
            demo,
            typeCheck,
            values2,
            values3,
          })}
        </>
      );
    };

    render(<Demo />);
  });

  // https://github.com/react-component/field-form/issues/431
  it('not trigger effect', () => {
    let updateA = 0;
    let updateB = 0;

    const Demo: React.FC = () => {
      const [form] = Form.useForm();
      const userA = Form.useWatch(['a'], form);
      const userB = Form.useWatch(['b'], form);

      React.useEffect(() => {
        updateA += 1;
      }, [userA]);
      React.useEffect(() => {
        updateB += 1;
      }, [userB]);

      return (
        <Form form={form}>
          <Field name={['a', 'name']}>
            <Input />
          </Field>
          <Field name={['b', 'name']}>
            <Input />
          </Field>
        </Form>
      );
    };

    const { container } = render(<Demo />);
    changeValue(container.querySelector<HTMLInputElement>('input'), 'bamboo');
    expect(updateA > updateB).toBeTruthy();
  });

  it('mount while unmount', () => {
    const Demo: React.FC = () => {
      const [form] = Form.useForm();
      const [type, setType] = useState(true);
      const name = Form.useWatch<string>('name', form);

      return (
        <Form form={form}>
          <button type="button" onClick={() => setType(c => !c)}>
            type
          </button>
          {type && (
            <Field name="name" key="a">
              <Input />
            </Field>
          )}
          {!type && (
            <Field name="name" key="b">
              <Input />
            </Field>
          )}
          <div className="value">{name}</div>
        </Form>
      );
    };
    const { container } = render(<Demo />);
    changeValue(container.querySelector<HTMLInputElement>('input'), 'bamboo');
    container.querySelector<HTMLButtonElement>('button').click();

    expect(container.querySelector<HTMLDivElement>('.value')?.textContent).toEqual('bamboo');
  });
  it('stringify error', () => {
    const obj: any = {};
    obj.name = obj;
    const str = stringify(obj);
    expect(typeof str === 'number').toBeTruthy();
  });
  it('first undefined', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const Demo: React.FC = () => {
      const formRef = useRef<FormInstance>(undefined);
      const name = Form.useWatch('name', formRef.current);
      const [, setUpdate] = useState({});
      return (
        <>
          <div className="setUpdate" onClick={() => setUpdate({})} />
          <div className="value">{name}</div>
          <Form ref={formRef} initialValues={{ name: 'default' }}>
            <Field name="name" key="a">
              <Input />
            </Field>
          </Form>
        </>
      );
    };
    const { container } = render(<Demo />);
    expect(container.querySelector<HTMLDivElement>('.value')?.textContent).toEqual('');
    fireEvent.click(container.querySelector<HTMLInputElement>('.setUpdate'));
    expect(container.querySelector<HTMLDivElement>('.value')?.textContent).toEqual('default');
    // fireEvent.change(container.querySelector<HTMLInputElement>('input'), {
    //   target: { value: 'bamboo' },
    // });
    changeValue(container.querySelector<HTMLInputElement>('input'), 'bamboo');
    expect(container.querySelector<HTMLDivElement>('.value')?.textContent).toEqual('bamboo');
    expect(errorSpy).not.toHaveBeenCalledWith(
      'Warning: useWatch requires a form instance since it can not auto detect from context.',
    );
    errorSpy.mockRestore();
  });

  it('dynamic change', () => {
    const Demo: React.FC = () => {
      const [form] = Form.useForm();
      const [watchPath, setWatchPath] = React.useState('light');
      const value = Form.useWatch(watchPath, form);

      return (
        <Form form={form} initialValues={{ light: 1128, bamboo: 903 }}>
          <Field name="light">
            <Input />
          </Field>
          <Field name="bamboo">
            <Input />
          </Field>
          <button
            onClick={() => {
              setWatchPath('bamboo');
            }}
          >
            {value}
          </button>
        </Form>
      );
    };

    const { container } = render(<Demo />);
    const btn = container.querySelector('button')!;
    expect(btn.textContent).toEqual('1128');

    fireEvent.click(btn);
    expect(btn.textContent).toEqual('903');
  });

  it('moves the subscription when the watched form changes', async () => {
    const Demo = ({ second }: { second: boolean }) => {
      const [firstForm] = Form.useForm();
      const [secondForm] = Form.useForm();
      const value = Form.useWatch('name', second ? secondForm : firstForm);

      return (
        <>
          <Form form={firstForm} initialValues={{ name: 'first' }}>
            <Field name="name">
              <Input />
            </Field>
          </Form>
          <Form form={secondForm} initialValues={{ name: 'second' }}>
            <Field name="name">
              <Input />
            </Field>
          </Form>
          <output>{value}</output>
        </>
      );
    };

    const { container, rerender } = render(<Demo second={false} />);
    await waitFakeTime();
    const inputs = container.querySelectorAll('input');
    const output = container.querySelector('output');
    expect(output.textContent).toBe('first');
    rerender(<Demo second />);
    expect(output.textContent).toBe('second');

    fireEvent.change(inputs[0], { target: { value: 'old' } });
    await waitFakeTime();
    expect(output.textContent).toBe('second');
    fireEvent.change(inputs[1], { target: { value: 'new' } });
    await waitFakeTime();
    expect(output.textContent).toBe('new');
  });

  it('refreshes unregistered values when preserve changes', () => {
    const Demo = ({ preserve }: { preserve: boolean }) => {
      const [form] = Form.useForm();
      const value = Form.useWatch('name', { form, preserve });
      return (
        <Form form={form} initialValues={{ name: 'hidden' }}>
          <output>{value}</output>
        </Form>
      );
    };

    const { container, rerender } = render(<Demo preserve={false} />);
    const output = container.querySelector('output');
    expect(output.textContent).toBe('');
    rerender(<Demo preserve />);
    expect(output.textContent).toBe('hidden');
    rerender(<Demo preserve={false} />);
    expect(output.textContent).toBe('');
  });

  it('useWatch with preserve option', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const Demo: React.FC = () => {
      const [form] = Form.useForm();
      const nameValuePreserve = Form.useWatch<string>('name', {
        form,
        preserve: true,
      });
      const nameValue = Form.useWatch<string>('name', form);
      React.useEffect(() => {
        console.log(nameValuePreserve, nameValue);
      }, [nameValuePreserve, nameValue]);


      return (
        <div>
          <Form form={form} initialValues={{ name: 'bamboo' }} />
          <div className="values">{nameValuePreserve}</div>
          <button className="test-btn" onClick={() => form.setFieldValue('name', 'light')} />
        </div>
      );
    };

    const { container } = render(<Demo />);
    await waitFakeTime();
    expect(logSpy).toHaveBeenCalledWith('bamboo', undefined); // initialValue

    fireEvent.click(container.querySelector('.test-btn'));
    await waitFakeTime();
    expect(logSpy).toHaveBeenCalledWith('light', undefined); // after setFieldValue

    logSpy.mockRestore();
  });
  it('selector', async () => {
    const Demo: React.FC = () => {
      const [form] = Form.useForm<{ name?: string }>();
      const nameValue = Form.useWatch(values => values.name, form);
      return (
        <div>
          <Form form={form}>
            <Field name="name" initialValue="bamboo">
              <Input />
            </Field>
          </Form>
          <div className="values">{nameValue}</div>
        </div>
      );
    };

    const { container } = render(<Demo />);
    await waitFakeTime();

    expect(container.querySelector<HTMLDivElement>('.values')?.textContent).toEqual('bamboo');
    const input = container.querySelectorAll<HTMLInputElement>('input');
    await changeValue(input[0], 'bamboo2');
    expect(container.querySelector<HTMLDivElement>('.values')?.textContent).toEqual('bamboo2');
  });
  it('selector by first no undefined', async () => {
    const list: any[] = [];
    const Demo = () => {
      const [form] = Form.useForm<{ name?: string }>();
      const data = Form.useWatch(values => values, form);
      list.push(data);
      return (
        <Form form={form}>
          <Field name="name" initialValue="bamboo">
            <Input />
          </Field>
        </Form>
      );
    };
    render(<Demo />);
    expect(list[0]).toEqual({});
    expect(list[1]).toEqual({ name: 'bamboo' });
  });

  it('list remove should not trigger intermediate undefined value', async () => {
    let snapshots: any[] = [];

    const Demo: React.FC = () => {
      const [form] = Form.useForm();
      const users = Form.useWatch<string[]>(['users'], form) || [];
      snapshots.push(users);

      return (
        <Form form={form}>
          <List name="users" initialValue={['bamboo', 'light']}>
            {(fields, { remove }) => (
              <div>
                {fields.map(field => (
                  <Field {...field} key={field.key} rules={[{ required: true }]}>
                    <div />
                  </Field>
                ))}
                <button
                  onClick={() => {
                    remove(1);
                  }}
                >
                  Remove 1
                </button>
              </div>
            )}
          </List>
        </Form>
      );
    };

    const { container } = render(<Demo />);
    await waitFakeTime();
    snapshots = [];

    fireEvent.click(container.querySelector('button'));;
    await waitFakeTime();

    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]).toEqual(['bamboo']);
  });
});
