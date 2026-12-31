import React from 'react';
import type { FormInstance } from '../src';
import Form, { Field, FieldContext } from '../src';
import { waitFakeTime } from './common/timeout';
import InfoField, { Input } from './common/InfoField';
import { changeValue, matchError, getInput, changeValueWithMockTimer } from './common';
import { act, fireEvent, render } from '@testing-library/react';

describe('Form.Dependencies', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('touched', async () => {
    jest.useFakeTimers();
    const form = React.createRef<FormInstance>();

    const { container } = render(
      <div>
        <Form ref={form}>
          <InfoField name="field_1" />
          <InfoField name="field_2" rules={[{ required: true }]} dependencies={['field_1']} />
        </Form>
      </div>,
    );

    // Not trigger if not touched
    await changeValueWithMockTimer(getInput(container, 0), ['bamboo', '']);
    matchError(getInput(container, 1, true), false);

    // Trigger if touched
    form.current?.setFields([{ name: 'field_2', touched: true }]);

    await changeValueWithMockTimer(getInput(container, 0), ['bamboo', '']);
    matchError(getInput(container, 1, true), true);
  });

  describe('initialValue', () => {
    function test(name: string, formProps = {}, fieldProps = {}) {
      it(name, async () => {
        jest.useFakeTimers();

        let validated = false;

        const { container } = render(
          <div>
            <Form {...formProps}>
              <InfoField name="field_1" />
              <InfoField
                name="field_2"
                rules={[
                  {
                    validator: async () => {
                      validated = true;
                    },
                  },
                ]}
                dependencies={['field_1']}
                {...fieldProps}
              />
            </Form>
          </div>,
        );

        // Not trigger if not touched
        await changeValue(getInput(container, 0), 'bamboo');
        await waitFakeTime();
        expect(validated).toBeTruthy();
      });
    }

    test('form level', { initialValues: { field_2: 'bamboo' } });
    test('field level', null, { initialValue: 'little' });
  });

  it('nest dependencies', async () => {
    const form = React.createRef<FormInstance>();
    let rendered = false;

    const { container } = render(
      <div>
        <Form ref={form}>
          <Field name="field_1">
            <Input />
          </Field>
          <Field name="field_2" dependencies={['field_1']}>
            <Input />
          </Field>
          <Field name="field_3" dependencies={['field_2']}>
            {control => {
              rendered = true;
              return <Input {...control} />;
            }}
          </Field>
        </Form>
      </div>,
    );

    form.current?.setFields([
      { name: 'field_1', touched: true },
      { name: 'field_2', touched: true },
      { name: 'field_3', touched: true },
    ]);

    rendered = false;
    await changeValue(getInput(container), '1');

    expect(rendered).toBeTruthy();
  });

  it('should work when field is dirty', async () => {
    jest.useFakeTimers();

    let pass = false;

    const { container } = render(
      <Form>
        <InfoField
          name="field_1"
          rules={[
            {
              validator: () => {
                if (pass) {
                  return Promise.resolve();
                }
                return Promise.reject('You should not pass');
              },
            },
          ]}
          dependencies={['field_2']}
        />

        <InfoField name="field_2" />

        <Field shouldUpdate>
          {(_, __, { resetFields }) => (
            <button
              type="button"
              onClick={() => {
                resetFields();
              }}
            />
          )}
        </Field>
      </Form>,
    );

    fireEvent.submit(container.querySelector('form')!);
    await waitFakeTime();
    matchError(getInput(container, 0, true), 'You should not pass');

    // Mock new validate
    pass = true;
    await changeValue(getInput(container, 1), 'bamboo');
    matchError(getInput(container, 0, true), false);

    // Should not validate after reset
    pass = false;
    fireEvent.click(container.querySelector('button')!);
    await changeValue(getInput(container, 1), 'light');
    matchError(getInput(container, 0, true), false);

    jest.useRealTimers();
  });

  it('should work as a shortcut when name is not provided', async () => {
    const spy = jest.fn();
    const { container } = render(
      <Form>
        <Field dependencies={['field_1']}>
          {() => {
            spy();
            return 'gogogo';
          }}
        </Field>
        <Field name="field_1">
          <Input />
        </Field>
        <Field name="field_2">
          <Input />
        </Field>
      </Form>,
    );
    expect(spy).toHaveBeenCalledTimes(1);
    await changeValue(getInput(container, 1), 'value2');
    // sync start
    //   valueUpdate -> not rerender
    //   depsUpdate  -> not rerender
    // sync end
    // async start
    //   validateFinish -> not rerender
    // async end
    expect(spy).toHaveBeenCalledTimes(1);
    await changeValue(getInput(container, 0), 'value1');
    // sync start
    //   valueUpdate -> not rerender
    //   depsUpdate  -> rerender by deps
    //   [ react rerender once -> 2 ]
    // sync end
    // async start
    //   validateFinish -> not rerender
    // async end
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('shows and clears dependency errors after validation', async () => {
    const form = React.createRef<FormInstance>();
    const { container } = render(
      <Form ref={form} initialValues={{ username: 'bamboo' }}>
        <Field name="username" rules={[{ required: true, message: 'Required' }]}>
          <Input />
        </Field>
        <Field dependencies={['username']}>
          {(_, __, context) => <span>{context.getFieldError('username')}</span>}
        </Field>
      </Form>,
    );

    await changeValue(getInput(container), '');
    expect(form.current.getFieldError('username')).toEqual(['Required']);
    expect(container.textContent).toBe('Required');

    await changeValue(getInput(container), 'light');
    expect(container.textContent).toBe('');
  });

  it('updates an element child once after manual async validation of a nested dependency', async () => {
    const form = React.createRef<FormInstance>();
    const name = ['user', 'username'];
    const spy = jest.fn();
    const ErrorMessage = () => {
      const context = React.useContext(FieldContext);
      spy();
      return <span>{context.getFieldError(name)}</span>;
    };
    const validator = async () => {
      throw new Error('Taken');
    };
    const { container } = render(
      <Form ref={form}>
        <Field name={name} rules={[{ validator }]}>
          <Input />
        </Field>
        <Field dependencies={[name]}>
          <ErrorMessage />
        </Field>
      </Form>,
    );

    expect(spy).toHaveBeenCalledTimes(1);
    await act(async () => {
      await expect(form.current.validateFields([name])).rejects.toMatchObject({
        errorFields: [{ name, errors: ['Taken'] }],
      });
    });
    expect(container.textContent).toBe('Taken');
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it.each([
    { dependencies: ['other'] },
    { dependencies: [['username', 'first']] },
    { dependencies: ['username'], name: 'untouched' },
    { dependencies: ['username'], shouldUpdate: false },
    { dependencies: ['username'], shouldUpdate: () => false },
  ])('does not re-render %p when username validation finishes', async props => {
    const form = React.createRef<FormInstance>();
    const spy = jest.fn(() => null);
    render(
      <Form ref={form} initialValues={{ username: 'bamboo' }}>
        <Field name="username" rules={[{ required: true }]}>
          <Input />
        </Field>
        <Field {...props}>{spy}</Field>
      </Form>,
    );

    await act(async () => {
      await form.current.validateFields(['username']);
    });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("shouldn't work when shouldUpdate is set", async () => {
    const spy = jest.fn();
    const { container } = render(
      <Form>
        <Field dependencies={['field_2']} shouldUpdate={() => true}>
          {() => {
            spy();
            return 'gogogo';
          }}
        </Field>
        <Field name="field_1">
          <Input />
        </Field>
        <Field name="field_2">
          <Input />
        </Field>
      </Form>,
    );
    expect(spy).toHaveBeenCalledTimes(1);
    await changeValue(getInput(container, 0), 'value1');
    // sync start
    //   valueUpdate -> rerender by shouldUpdate
    //   depsUpdate  -> rerender by deps
    //   [ react rerender once -> 2 ]
    // sync end
    expect(spy).toHaveBeenCalledTimes(2);

    await changeValue(getInput(container, 1), 'value2');
    // sync start
    //   valueUpdate -> rerender by shouldUpdate
    //   depsUpdate  -> rerender by deps
    //   [ react rerender once -> 3 ]
    // sync end
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it('shouldUpdate false should not update', () => {
    let counter = 0;
    const formRef = React.createRef<FormInstance>();

    const { container } = render(
      <Form ref={formRef}>
        <Field name="little" preserve={false}>
          <Input />
        </Field>

        <Field shouldUpdate={(prev, next) => prev.little !== next.little}>
          {(_, __, form) => {
            // Fill to hide
            if (!form.getFieldValue('little')) {
              return <InfoField name="bamboo" preserve={false} />;
            }

            return null;
          }}
        </Field>

        <Field shouldUpdate={() => false}>
          {() => {
            counter += 1;
            return null;
          }}
        </Field>
      </Form>,
    );
    expect(counter).toEqual(1);
    expect(container.querySelectorAll('input')).toHaveLength(2);

    // hide should not re-render
    fireEvent.change(getInput(container, 0), { target: { value: '1' } });
    expect(container.querySelectorAll('input')).toHaveLength(1);
    expect(counter).toEqual(1);
  });

  it('error should be cleared when dependency field changes and rule becomes false', async () => {
    const Demo = () => {
      const [form] = Form.useForm();
      const type = Form.useWatch('type', form);

      return (
        <Form form={form}>
          <InfoField name="type">
            <Input />
          </InfoField>
          <InfoField name="name" rules={[{ required: type !== '1' }]} dependencies={['type']}>
            <Input />
          </InfoField>
        </Form>
      );
    };

    const { container } = render(<Demo />);
    await changeValue(getInput(container, 1), ['bamboo', '']);
    matchError(container, true);

    // Change type to make rule true
    await changeValue(getInput(container), '1');
    matchError(container, false);
  });

  it('mixed field list should not missing value with onValuesChange', () => {
    const onValuesChange = jest.fn();

    const { container } = render(
      <Form
        initialValues={{ rules: [{ name: 'test', triggers: [] }] }}
        onValuesChange={onValuesChange}
      >
        <Form.List name="rules">
          {fields =>
            fields.map(field => (
              <div key={field.key}>
                <Field {...field} name={[field.name, 'name']}>
                  <Input />
                </Field>

                <Form.List name={[field.name, 'triggers']}>
                  {(triggerFields, { add }) => (
                    <>
                      {triggerFields.map(triggerField => (
                        <Field {...triggerField} key={triggerField.key}>
                          <Input />
                        </Field>
                      ))}
                      <button type="button" onClick={() => add('trigger_1')}>
                        Add trigger
                      </button>
                    </>
                  )}
                </Form.List>
              </div>
            ))
          }
        </Form.List>
      </Form>,
    );

    fireEvent.click(container.querySelector('button')!);

    expect(onValuesChange).toHaveBeenLastCalledWith(
      expect.anything(),
      { rules: [{ name: 'test', triggers: ['trigger_1'] }] },
    );
  });

  it('mixed field list remove should not missing value with onValuesChange', () => {
    const onValuesChange = jest.fn();

    const { container } = render(
      <Form
        initialValues={{ rules: [{ name: 'test', triggers: ['trigger_1', 'trigger_2'] }] }}
        onValuesChange={onValuesChange}
      >
        <Form.List name="rules">
          {fields =>
            fields.map(field => (
              <div key={field.key}>
                <Field {...field} name={[field.name, 'name']}>
                  <Input />
                </Field>

                <Form.List name={[field.name, 'triggers']}>
                  {(triggerFields, { remove }) => (
                    <>
                      {triggerFields.map(triggerField => (
                        <Field {...triggerField} key={triggerField.key}>
                          <Input />
                        </Field>
                      ))}
                      <button type="button" onClick={() => remove(0)}>
                        Remove trigger
                      </button>
                    </>
                  )}
                </Form.List>
              </div>
            ))
          }
        </Form.List>
      </Form>,
    );

    fireEvent.click(container.querySelector('button')!);

    expect(onValuesChange).toHaveBeenLastCalledWith(
      expect.anything(),
      { rules: [{ name: 'test', triggers: ['trigger_2'] }] },
    );
  });
});
