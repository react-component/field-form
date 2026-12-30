import { act, fireEvent, render } from '@testing-library/react';
import { resetWarned } from '@rc-component/util';
import React from 'react';
import type { FormInstance } from '../src';
import Form, { Field, useForm } from '../src';
import { changeValue, getInput, matchError } from './common';
import InfoField, { Input } from './common/InfoField';
import timeout, { waitFakeTime } from './common/timeout';

import type { FormRef, Meta } from '@/interface';
describe('Form.Basic', () => {
  describe('create form', () => {
    const Content: React.FC = () => (
      <div>
        <Field name="light">
          <Input />
        </Field>
        <Field name="bamboo">{() => null}</Field>
        <InfoField />
      </div>
    );

    it('sub component', () => {
      const { container } = render(
        <Form>
          <Content />
        </Form>,
      );
      expect(container.querySelector<HTMLFormElement>('form')).toBeTruthy();
      expect(container.querySelectorAll<HTMLInputElement>('input').length).toBe(2);
    });

    describe('component', () => {
      it('without dom', () => {
        const { container } = render(
          <Form component={false}>
            <Content />
          </Form>,
        );
        expect(container.querySelectorAll<HTMLFormElement>('form').length).toBe(0);
        expect(container.querySelectorAll<HTMLInputElement>('input').length).toBe(2);
      });

      it('use string', () => {
        const { container } = render(
          <Form component="pre">
            <Content />
          </Form>,
        );
        expect(container.querySelectorAll<HTMLFormElement>('form').length).toBe(0);
        expect(container.querySelectorAll<HTMLPreElement>('pre').length).toBe(1);
        expect(container.querySelectorAll<HTMLInputElement>('input').length).toBe(2);
      });

      it('use component', () => {
        const Component: React.FC<any> = ({ children }) => (
          <div className="customize">{children}</div>
        );
        const { container } = render(
          <Form component={Component}>
            <Content />
          </Form>,
        );
        expect(container.querySelectorAll<HTMLFormElement>('form').length).toBe(0);
        expect(container.querySelectorAll<HTMLDivElement>('.customize').length).toBe(1);
        expect(container.querySelectorAll<HTMLInputElement>('input').length).toBe(2);
      });
    });

    describe('render props', () => {
      it('normal', () => {
        const { container } = render(
          <Form>
            <Content />
          </Form>,
        );
        expect(container.querySelector<HTMLFormElement>('form')).toBeTruthy();
        expect(container.querySelectorAll<HTMLInputElement>('input').length).toBe(2);
      });
      it('empty', () => {
        const { container } = render(<Form>{() => null}</Form>);
        expect(container.querySelector<HTMLFormElement>('form')).toBeTruthy();
      });
    });
  });

  it('tracks literal and nested field names separately', async () => {
    const form = React.createRef<FormRef>();
    const literal = 'Shipping__@field_split__string:address';
    const nested = ['Shipping', 'address'];
    const { container } = render(
      <Form ref={form}>
        <InfoField name={literal} />
        <InfoField name={nested} />
      </Form>,
    );

    await changeValue(getInput(container, 0), 'Bamboo');
    expect(form.current.isFieldsTouched([literal, nested], true)).toBe(false);

    await changeValue(getInput(container, 1), 'Light');
    expect(form.current.isFieldsTouched([literal, nested], true)).toBe(true);
  });

  it('fields touched', async () => {
    const form = React.createRef<FormRef>();

    const { container } = render(
      <div>
        <Form ref={form}>
          <InfoField name="username" />
          <InfoField name="password" />
          <Field>{() => null}</Field>
        </Form>
      </div>,
    );

    expect(form.current?.isFieldsTouched()).toBeFalsy();
    expect(form.current?.isFieldsTouched(['username', 'password'])).toBeFalsy();

    await changeValue(getInput(container, 0), 'Bamboo');
    expect(form.current?.isFieldsTouched()).toBeTruthy();
    expect(form.current?.isFieldsTouched(['username', 'password'])).toBeTruthy();
    expect(form.current?.isFieldsTouched(true)).toBeFalsy();
    expect(form.current?.isFieldsTouched(['username', 'password'], true)).toBeFalsy();

    await changeValue(getInput(container, 1), 'Light');
    expect(form.current?.isFieldsTouched()).toBeTruthy();
    expect(form.current?.isFieldsTouched(['username', 'password'])).toBeTruthy();
    expect(form.current?.isFieldsTouched(true)).toBeTruthy();
    expect(form.current?.isFieldsTouched(['username', 'password'], true)).toBeTruthy();

    // nativeElementRef
    expect(form.current?.nativeElement).toBeTruthy();
  });

  it('tracks touched state for a field name containing a line break', async () => {
    const form = React.createRef<FormRef>();
    const name = 'Shipping\naddress';
    const { container } = render(
      <Form ref={form}>
        <InfoField name={name} />
      </Form>,
    );

    expect(form.current.isFieldTouched(name)).toBe(false);
    await changeValue(getInput(container), 'Bamboo');
    expect(form.current.isFieldTouched(name)).toBe(true);
  });

  describe('reset form', () => {
    function resetTest(name: string, ...args) {
      it(name, async () => {
        const form = React.createRef<FormRef>();
        const onReset = jest.fn();
        const onMeta = jest.fn();

        const { container } = render(
          <div>
            <Form ref={form}>
              <Field
                name="username"
                rules={[{ required: true }]}
                onReset={onReset}
                onMetaChange={onMeta}
              >
                <Input data-name="username" />
              </Field>
            </Form>
          </div>,
        );

        await changeValue(getInput(container, 'username'), 'Bamboo');
        expect(form.current?.getFieldValue('username')).toEqual('Bamboo');
        expect(form.current?.getFieldError('username')).toEqual([]);
        expect(form.current?.isFieldTouched('username')).toBeTruthy();
        expect(onMeta).toHaveBeenCalledWith(
          expect.objectContaining({ touched: true, errors: [], warnings: [] }),
        );
        expect(onReset).not.toHaveBeenCalled();
        onMeta.mockRestore();
        onReset.mockRestore();

        form.current?.resetFields(...args);
        expect(form.current?.getFieldValue('username')).toEqual(undefined);
        expect(form.current?.getFieldError('username')).toEqual([]);
        expect(form.current?.isFieldTouched('username')).toBeFalsy();
        expect(onMeta).toHaveBeenCalledWith(
          expect.objectContaining({ touched: false, errors: [], warnings: [] }),
        );
        expect(onReset).toHaveBeenCalled();
        onMeta.mockRestore();
        onReset.mockRestore();

        await changeValue(getInput(container, 'username'), '');
        expect(form.current?.getFieldValue('username')).toEqual('');
        expect(form.current?.getFieldError('username')).toEqual(["'username' is required"]);
        expect(form.current?.isFieldTouched('username')).toBeTruthy();
        expect(onMeta).toHaveBeenCalledWith(
          expect.objectContaining({
            touched: true,
            errors: ["'username' is required"],
            warnings: [],
          }),
        );
        expect(onReset).not.toHaveBeenCalled();
        onMeta.mockRestore();
        onReset.mockRestore();

        form.current?.resetFields(...args);
        expect(form.current?.getFieldValue('username')).toEqual(undefined);
        expect(form.current?.getFieldError('username')).toEqual([]);
        expect(form.current?.isFieldTouched('username')).toBeFalsy();
        expect(onMeta).toHaveBeenCalledWith(
          expect.objectContaining({ touched: false, errors: [], warnings: [] }),
        );
        expect(onReset).toHaveBeenCalled();
      });
    }

    resetTest('with field name', ['username']);
    resetTest('without field name');
    resetTest('with true and no filter', true);

    it('filters a reset by metadata without touching skipped fields or stored values', () => {
      const form = React.createRef<FormRef>();
      const resetName = jest.fn();
      const resetTeam = jest.fn();
      render(
        <Form ref={form} initialValues={{ team: 'blue' }}>
          <Field name="name" initialValue="Bamboo" onReset={resetName}>
            <Input />
          </Field>
          <Field name="team" onReset={resetTeam}>
            <Input />
          </Field>
        </Form>,
      );
      act(() => {
        form.current.setFields([
          { name: 'name', value: 'new name', touched: true, errors: ['required'] },
          { name: 'team', value: 'green', touched: true, warnings: ['keep'] },
          { name: 'hidden', value: 'stored' },
        ]);
      });
      act(() => form.current.resetFields(true, meta => !!meta?.errors.length));
      expect(form.current.getFieldsValue(true)).toEqual({
        name: 'Bamboo',
        team: 'green',
        hidden: 'stored',
      });
      expect(form.current.isFieldTouched('name')).toBe(false);
      expect(form.current.getFieldError('name')).toEqual([]);
      expect(form.current.isFieldTouched('team')).toBe(true);
      expect(form.current.getFieldWarning('team')).toEqual(['keep']);
      expect(resetName).toHaveBeenCalledTimes(1);
      expect(resetTeam).not.toHaveBeenCalled();
    });

    it('limits a filtered reset to matching list children and does nothing for no matches', () => {
      const form = React.createRef<FormRef>();
      const reset = jest.fn();
      render(
        <Form ref={form} initialValues={{ users: ['a', 'b'], role: 'reader' }}>
          <Form.List name="users">
            {fields =>
              fields.map(({ key, name }) => (
                <Field key={key} name={name} onReset={reset}>
                  <Input />
                </Field>
              ))
            }
          </Form.List>
          <Field name="role">
            <Input />
          </Field>
        </Form>,
      );
      act(() => form.current.setFieldsValue({ users: ['A', 'B'], role: 'editor' }));
      act(() => form.current.resetFields(['users'], () => false));
      expect(reset).not.toHaveBeenCalled();
      expect(form.current.getFieldValue('users')).toEqual(['A', 'B']);

      act(() => form.current.resetFields(['users'], meta => meta?.name[1] !== 1));
      expect(form.current.getFieldsValue(true)).toEqual({ users: ['a', 'B'], role: 'editor' });
      expect(reset).toHaveBeenCalledTimes(1);
    });

    it.each([{ scope: true as const }, { scope: ['shared'] }])(
      'selects same-name fields independently for $scope',
      async ({ scope }) => {
        const form = React.createRef<FormRef>();
        const first = jest.fn();
        const second = jest.fn();
        const meta: Meta[] = [];
        const { container } = render(
          <Form ref={form} initialValues={{ shared: 'initial' }}>
            {[first, second].map((onReset, index) => (
              <Field
                key={index}
                name="shared"
                rules={[{ len: 7, message: 'length', warningOnly: index === 1 }]}
                onReset={onReset}
              >
                {(control, fieldMeta) => {
                  meta[index] = fieldMeta;
                  return <Input {...control} />;
                }}
              </Field>
            ))}
          </Form>,
        );
        act(() => form.current.setFieldsValue({ shared: 'edit' }));
        await act(async () => {
          await form.current.validateFields().catch(() => {});
        });
        expect(meta[0].errors).toEqual(['length']);
        expect(meta[1].warnings).toEqual(['length']);
        act(() => form.current.resetFields(scope, m => !!m?.errors.length));

        expect(first).toHaveBeenCalledTimes(1);
        expect(second).not.toHaveBeenCalled();
        expect(meta[0].errors).toEqual([]);
        expect(meta[1].warnings).toEqual(['length']);
        expect(meta[1].touched).toBe(true);
        expect(Array.from(container.querySelectorAll('input'), el => el.value)).toEqual([
          'initial',
          'initial',
        ]);
      },
    );

    it('reads parent initialValue when resetting selected leaves only', () => {
      const form = React.createRef<FormRef>();
      render(
        <Form ref={form}>
          <Field name="profile" initialValue={{ name: 'old', detail: { id: 0 } }}>
            {() => null}
          </Field>
          <Field name={['profile', 'name']}>{() => null}</Field>
          <Field name={['profile', 'detail', 'id']}>{() => null}</Field>
          <Field name={['profile', 'role']}>{() => null}</Field>
        </Form>,
      );
      act(() => {
        form.current.setFieldsValue({
          profile: { name: 'edit', detail: { id: 1 }, role: 'keep', extra: 2 },
        });
      });
      act(() => form.current.resetFields(['profile'], meta => !meta?.name.includes('role')));
      expect(form.current.getFieldValue('profile')).toEqual({
        name: 'old',
        detail: { id: 0 },
        role: 'keep',
        extra: 2,
      });
    });

    it('reads list initialValue without resetting excluded rows', () => {
      const form = React.createRef<FormRef>();
      render(
        <Form ref={form}>
          <Form.List name="users" initialValue={['a', 'b']}>
            {fields =>
              fields.map(({ key, name }) => (
                <Field key={key} name={name}>
                  {() => null}
                </Field>
              ))
            }
          </Form.List>
        </Form>,
      );
      act(() => form.current.setFieldsValue({ users: ['edit', 'keep'] }));
      act(() => form.current.resetFields(true, meta => meta?.name[1] === 0));
      expect(form.current.getFieldValue('users')).toEqual(['a', 'keep']);
    });

    it('resets parent metadata without replacing unselected descendants', () => {
      const form = React.createRef<FormRef>();
      const { container } = render(
        <Form ref={form} initialValues={{ profile: { name: 'old' } }}>
          <Field name="profile">{() => null}</Field>
          <Field name={['profile', 'name']}>
            <Input />
          </Field>
        </Form>,
      );
      act(() => {
        form.current.setFieldsValue({ profile: { name: 'edited', hidden: 1 } });
        form.current.setFields([{ name: 'profile', errors: ['invalid'] }]);
      });
      act(() => form.current.resetFields(true, meta => !!meta?.errors.length));
      expect(form.current.getFieldError('profile')).toEqual([]);
      expect(form.current.getFieldValue('profile')).toEqual({ name: 'edited', hidden: 1 });
      expect(getInput(container).value).toBe('edited');

      act(() => form.current.resetFields(true, meta => meta?.name.length === 2));
      expect(form.current.getFieldValue('profile')).toEqual({ name: 'old', hidden: 1 });
      expect(getInput(container).value).toBe('old');
    });

    it('inherits a nested list default without replacing its other entries', () => {
      const form = React.createRef<FormRef>();
      render(
        <Form ref={form}>
          <Form.List name="users" initialValue={[{}, { skills: ['outer', 'b'] }]}>
            {users =>
              users.map(user => (
                <Form.List key={user.key} name={[user.name, 'skills']} initialValue={['a', 'b']}>
                  {skills =>
                    skills.map(skill => (
                      <Field key={skill.key} name={skill.name}>
                        {() => null}
                      </Field>
                    ))
                  }
                </Form.List>
              ))
            }
          </Form.List>
        </Form>,
      );
      act(() => {
        form.current.setFieldsValue({ users: [{ skills: ['A', 'B'] }, { skills: ['C', 'D'] }] });
      });
      act(() => form.current.resetFields(['users'], meta => meta?.name[3] === 0));
      expect(form.current.getFieldValue(['users', 0, 'skills'])).toEqual(['a', 'B']);
      expect(form.current.getFieldValue(['users', 1, 'skills'])).toEqual(['outer', 'D']);
    });

    it.each([
      [0, '0'],
      ['0', 0],
    ])('protects children when a parent index is %j and the child uses %j', (parent, child) => {
      const form = React.createRef<FormRef>();
      const reset = jest.fn();
      render(
        <Form ref={form} initialValues={{ rows: [{ name: 'old' }] }}>
          <Field name={['rows', parent]} onReset={reset}>
            {() => null}
          </Field>
          <Field name={['rows', child, 'name']}>
            <Input />
          </Field>
        </Form>,
      );
      act(() => form.current.setFieldsValue({ rows: [{ name: 'edited', extra: 1 }] }));
      act(() => form.current.resetFields(true, meta => meta?.name.length === 2));
      expect(reset).toHaveBeenCalledTimes(1);
      expect(form.current.getFieldValue('rows')).toEqual([{ name: 'edited', extra: 1 }]);
      expect(form.current.isFieldTouched(['rows', child, 'name'])).toBe(true);
    });

    it.each([
      [0, '0'],
      ['0', 0],
      [0, 0],
      ['0', '0'],
    ])('inherits initialValue across parent index %j and child index %j', (parent, child) => {
      const form = React.createRef<FormRef>();
      render(
        <Form ref={form}>
          <Field name={['rows', parent]} initialValue={{ name: 'x' }}>
            {() => null}
          </Field>
          <Field name={['rows', child, 'name']}>
            <Input />
          </Field>
        </Form>,
      );
      expect(form.current.getFieldValue(['rows', child, 'name'])).toBe('x');
      act(() => form.current.setFieldsValue({ rows: [{ name: 'edited', extra: 1 }] }));
      act(() => form.current.resetFields(true, () => true));
      expect(form.current.getFieldValue(['rows', parent])).toEqual({ name: 'x', extra: 1 });
    });

    it('keeps excluded children mounted when resetting their parent metadata', () => {
      const form = React.createRef<FormRef>();
      const { container } = render(
        <Form ref={form} initialValues={{ profile: { name: 'old' } }}>
          <Field name="profile">
            {() => (
              <Field name={['profile', 'name']} preserve={false}>
                <Input />
              </Field>
            )}
          </Field>
        </Form>,
      );
      act(() => form.current.setFieldsValue({ profile: { name: 'edited' } }));
      const child = getInput(container);
      act(() => form.current.resetFields(true, meta => meta?.name.length === 1));
      expect(getInput(container)).toBe(child);
      expect(form.current.isFieldTouched(['profile', 'name'])).toBe(true);
      expect(form.current.getFieldValue(['profile', 'name'])).toBe('edited');
    });

    it('not affect others', async () => {
      const form = React.createRef<FormRef>();

      const { container } = render(
        <div>
          <Form ref={form}>
            <Field name="username" rules={[{ required: true }]}>
              <Input data-name="username" />
            </Field>

            <Field name="password" rules={[{ required: true }]}>
              <Input data-name="password" />
            </Field>
          </Form>
        </div>,
      );

      await changeValue(getInput(container, 'username'), 'Bamboo');
      await changeValue(getInput(container, 'password'), ['bamboo', '']);

      form.current?.resetFields(['username']);

      expect(form.current?.getFieldValue('username')).toEqual(undefined);
      expect(form.current?.getFieldError('username')).toEqual([]);
      expect(form.current?.isFieldTouched('username')).toBeFalsy();
      expect(form.current?.getFieldValue('password')).toEqual('');
      expect(form.current?.getFieldError('password')).toEqual(["'password' is required"]);
      expect(form.current?.isFieldTouched('password')).toBeTruthy();
    });

    it('remove Field should trigger onMetaChange', () => {
      const onMetaChange = jest.fn();
      const { unmount } = render(
        <Form>
          <Field name="username" onMetaChange={onMetaChange}>
            <Input />
          </Field>
        </Form>,
      );
      unmount();
      expect(onMetaChange).toHaveBeenCalledWith(expect.objectContaining({ destroy: true }));
    });
  });

  it('should throw if no Form in use', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <Field>
        <Input />
      </Field>,
    );

    expect(errorSpy).toHaveBeenCalledWith(
      'Warning: Can not find FormContext. Please make sure you wrap Field under Form.',
    );

    errorSpy.mockRestore();
  });

  it('keep origin input function', async () => {
    const onChange = jest.fn();
    const onValuesChange = jest.fn();
    const { container } = render(
      <Form onValuesChange={onValuesChange}>
        <Field name="username">
          <Input onChange={onChange} />
        </Field>
      </Form>,
    );

    await changeValue(getInput(container), 'Bamboo');
    expect(onValuesChange).toHaveBeenCalledWith({ username: 'Bamboo' }, { username: 'Bamboo' });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ target: getInput(container) }));
  });

  it('onValuesChange should not return fully value', async () => {
    const onValuesChange = jest.fn();

    const Demo: React.FC<any> = ({ showField = true }) => (
      <Form onValuesChange={onValuesChange} initialValues={{ light: 'little' }}>
        {showField && (
          <Field name="light">
            <Input data-name="light" />
          </Field>
        )}
        <Field name="bamboo">
          <Input data-name="bamboo" />
        </Field>
      </Form>
    );

    const { container, rerender } = render(<Demo />);
    await changeValue(getInput(container, 'bamboo'), 'cute');
    expect(onValuesChange).toHaveBeenCalledWith(expect.anything(), {
      light: 'little',
      bamboo: 'cute',
    });

    onValuesChange.mockReset();
    // wrapper.setProps({ showField: false });
    rerender(<Demo showField={false} />);
    await changeValue(getInput(container, 'bamboo'), 'beauty');
    expect(onValuesChange).toHaveBeenCalledWith(expect.anything(), { bamboo: 'beauty' });
  });
  it('should call onReset fn, when the button is clicked', async () => {
    const resetFn = jest.fn();
    const { container } = render(
      <Form onReset={resetFn}>
        <InfoField name={'user'}>
          <Input />
        </InfoField>
        <button type="reset">reset</button>
      </Form>,
    );
    await changeValue(getInput(container), 'Bamboo');
    fireEvent.reset(container.querySelector('form'));
    await timeout();
    expect(resetFn).toHaveBeenCalledTimes(1);
    expect(getInput(container).value).toEqual('');
  });
  it('submit', async () => {
    jest.useFakeTimers();

    const onFinish = jest.fn();
    const onFinishFailed = jest.fn();

    const { container } = render(
      <Form onFinish={onFinish} onFinishFailed={onFinishFailed}>
        <InfoField name="user" rules={[{ required: true }]}>
          <Input />
        </InfoField>
      </Form>,
    );

    // Not trigger
    fireEvent.submit(container.querySelector('form'));
    await waitFakeTime();
    matchError(container, "'user' is required");
    expect(onFinish).not.toHaveBeenCalled();
    expect(onFinishFailed).toHaveBeenCalledWith({
      message: "'user' is required",
      errorFields: [{ name: ['user'], errors: ["'user' is required"], warnings: [] }],
      outOfDate: false,
      values: {
        user: undefined,
      },
    });

    onFinish.mockReset();
    onFinishFailed.mockReset();

    // Trigger
    await changeValue(getInput(container), 'Bamboo');
    fireEvent.submit(container.querySelector('form'));
    await waitFakeTime();
    matchError(container, false);
    expect(onFinish).toHaveBeenCalledWith({ user: 'Bamboo' });
    expect(onFinishFailed).not.toHaveBeenCalled();

    jest.useRealTimers();
  });

  it('getInternalHooks should not usable by user', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const form = React.createRef<FormRef>();
    render(
      <div>
        <Form ref={form} />
      </div>,
    );

    expect((form.current as any)?.getInternalHooks()).toEqual(null);

    expect(errorSpy).toHaveBeenCalledWith(
      'Warning: `getInternalHooks` is internal usage. Should not call directly.',
    );

    errorSpy.mockRestore();
  });

  it('valuePropName', async () => {
    const form = React.createRef<FormRef>();
    const { container } = render(
      <div>
        <Form ref={form}>
          <Field name="check" valuePropName="checked">
            <Input type="checkbox" />
          </Field>
        </Form>
      </div>,
    );

    // wrapper.find('input[type="checkbox"]').simulate('change', { target: { checked: true } });
    fireEvent.click(container.querySelector('input[type="checkbox"]'));
    await timeout();
    expect(form.current?.getFieldsValue()).toEqual({ check: true });

    // wrapper.find('input[type="checkbox"]').simulate('change', { target: { checked: false } });
    fireEvent.click(container.querySelector('input[type="checkbox"]'));
    await timeout();
    expect(form.current?.getFieldsValue()).toEqual({ check: false });
  });

  it('getValueProps', async () => {
    const { container } = render(
      <div>
        <Form initialValues={{ test: 'bamboo' }}>
          <Field name="test" getValueProps={val => ({ 'data-light': val })}>
            <span className="anything" />
          </Field>
        </Form>
      </div>,
    );

    expect(container.querySelector('.anything')).toHaveAttribute('data-light', 'bamboo');
  });

  it('getValueProps should not throw if return empty', async () => {
    const { container } = render(
      <div>
        <Form initialValues={{ test: 'bamboo' }}>
          <Field name="test" getValueProps={() => null}>
            <span className="anything" />
          </Field>
        </Form>
      </div>,
    );

    expect(container.querySelector('.anything')).toBeTruthy();
  });

  it('getValueProps should not be executed when name does not exist', async () => {
    const getValueProps1 = jest.fn();
    const getValueProps2 = jest.fn();

    render(
      <div>
        <Form initialValues={{ test: 'bamboo' }}>
          <Field getValueProps={getValueProps1}>
            <span className="anything" />
          </Field>
          <Field getValueProps={getValueProps2}>{() => <span className="anything" />}</Field>
        </Form>
      </div>,
    );

    expect(getValueProps1).not.toHaveBeenCalled();
    expect(getValueProps2).not.toHaveBeenCalled();
  });

  describe('shouldUpdate', () => {
    it('work', async () => {
      let isAllTouched: boolean;
      let hasError: number;

      const { container } = render(
        <Form>
          <Field name="username" rules={[{ required: true }]}>
            <Input data-name="username" />
          </Field>
          <Field name="password" rules={[{ required: true }]}>
            <Input data-name="password" />
          </Field>
          <Field shouldUpdate>
            {(_, __, { getFieldsError, isFieldsTouched }) => {
              isAllTouched = isFieldsTouched(true);
              hasError = getFieldsError().filter(({ errors }) => errors.length).length;

              return null;
            }}
          </Field>
        </Form>,
      );

      await changeValue(getInput(container, 'username'), ['bamboo', '']);
      expect(isAllTouched).toBeFalsy();
      expect(hasError).toBeTruthy();

      await changeValue(getInput(container, 'username'), 'Bamboo');
      expect(isAllTouched).toBeFalsy();
      expect(hasError).toBeFalsy();

      await changeValue(getInput(container, 'password'), 'Light');
      expect(isAllTouched).toBeTruthy();
      expect(hasError).toBeFalsy();

      await changeValue(getInput(container, 'password'), '');
      expect(isAllTouched).toBeTruthy();
      expect(hasError).toBeTruthy();
    });

    it('true will force one more update', async () => {
      let renderPhase = 0;

      const { container } = render(
        <Form initialValues={{ username: 'light' }}>
          <Field name="username">
            <Input />
          </Field>
          <Field shouldUpdate>
            {(_, __, form) => {
              renderPhase += 1;
              return (
                <span
                  id="holder"
                  data-touched={JSON.stringify(form?.isFieldsTouched(true))}
                  data-value={JSON.stringify(form?.getFieldsValue())}
                />
              );
            }}
          </Field>
        </Form>,
      );

      // const props = wrapper.find('#holder').props();
      expect(renderPhase).toEqual(2);
      // expect(props['data-touched']).toBeFalsy();
      // expect(props['data-value']).toEqual({ username: 'light' });
      expect(container.querySelector('#holder')).toHaveAttribute('data-touched', 'false');
      expect(container.querySelector('#holder')).toHaveAttribute(
        'data-value',
        '{"username":"light"}',
      );
    });
  });

  describe('setFields', () => {
    it('should work', () => {
      const form = React.createRef<FormRef>();
      const { container } = render(
        <div>
          <Form ref={form}>
            <InfoField name="username">
              <Input />
            </InfoField>
          </Form>
        </div>,
      );

      act(() => {
        form.current?.setFields([
          { name: 'username', touched: false, validating: true, errors: ['Set It!'] },
        ]);
      });

      matchError(container, 'Set It!');
      expect(container.querySelector('.validating')).toBeTruthy();
      expect(form.current?.isFieldsTouched()).toBeFalsy();
    });

    it('should trigger by setField', () => {
      const triggerUpdate = jest.fn();
      const formRef = React.createRef<FormRef>();

      render(
        <div>
          <Form ref={formRef}>
            <Field shouldUpdate={(prev, next) => prev.value !== next.value}>
              {() => {
                triggerUpdate();
                return <input />;
              }}
            </Field>
          </Form>
        </div>,
      );

      triggerUpdate.mockReset();

      // Not trigger render
      act(() => {
        formRef.current.setFields([{ name: 'others', value: 'no need to update' }]);
      });

      expect(triggerUpdate).not.toHaveBeenCalled();

      // Trigger render
      act(() => {
        formRef.current.setFields([{ name: 'value', value: 'should update' }]);
      });

      expect(triggerUpdate).toHaveBeenCalled();
    });
  });

  it('render props get meta', () => {
    let called1 = false;
    let called2 = false;

    render(
      <Form>
        <Field name="Light">
          {(_, meta) => {
            expect(meta.name).toEqual(['Light']);
            called1 = true;
            return null;
          }}
        </Field>
        <Field name={['Bamboo', 'Best']}>
          {(_, meta) => {
            expect(meta.name).toEqual(['Bamboo', 'Best']);
            called2 = true;
            return null;
          }}
        </Field>
      </Form>,
    );

    expect(called1).toBeTruthy();
    expect(called2).toBeTruthy();
  });

  it('setFieldsValue should clean up status', async () => {
    const form = React.createRef<FormRef>();
    let currentMeta: Meta = null;

    const { container } = render(
      <div>
        <Form ref={form}>
          <Field name="normal" rules={[{ validator: () => new Promise(() => {}) }]}>
            {(control, meta) => {
              currentMeta = meta;
              return <Input {...control} />;
            }}
          </Field>
        </Form>
      </div>,
    );

    // Init
    expect(form.current?.getFieldValue('normal')).toBe(undefined);
    expect(form.current?.isFieldTouched('normal')).toBeFalsy();
    expect(form.current?.getFieldError('normal')).toEqual([]);
    expect(currentMeta.validating).toBeFalsy();

    // Set it
    act(() => {
      form.current?.setFieldsValue({ normal: 'Light' });
    });

    expect(form.current?.getFieldValue('normal')).toBe('Light');
    expect(form.current?.isFieldTouched('normal')).toBeTruthy();
    expect(form.current?.getFieldError('normal')).toEqual([]);
    expect(currentMeta.validating).toBeFalsy();

    // Input it
    await changeValue(getInput(container), 'Bamboo');

    expect(form.current?.getFieldValue('normal')).toBe('Bamboo');
    expect(form.current?.isFieldTouched('normal')).toBeTruthy();
    expect(form.current?.getFieldError('normal')).toEqual([]);
    expect(currentMeta.validating).toBeTruthy();

    // Set it again
    act(() => {
      form.current?.setFieldsValue({ normal: 'Light' });
    });

    expect(form.current?.getFieldValue('normal')).toBe('Light');
    expect(form.current?.isFieldTouched('normal')).toBeTruthy();
    expect(form.current?.getFieldError('normal')).toEqual([]);
    expect(currentMeta.validating).toBeFalsy();
  });

  it('warning if invalidate element', () => {
    resetWarned();
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <div>
        <Form>
          {/* @ts-ignore */}
          <Field>
            <h1 key="1">Light</h1>
            <h2 key="2">Bamboo</h2>
          </Field>
        </Form>
      </div>,
    );
    expect(errorSpy).toHaveBeenCalledWith(
      'Warning: `children` of Field is not validate ReactElement.',
    );
    errorSpy.mockRestore();
  });

  it('warning if call function before set prop', () => {
    jest.useFakeTimers();
    resetWarned();
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    const Test: React.FC = () => {
      const [form] = useForm();
      form.getFieldsValue();

      return <Form />;
    };

    render(<Test />);

    jest.runAllTimers();
    expect(errorSpy).toHaveBeenCalledWith(
      'Warning: Instance created by `useForm` is not connected to any Form element. Forget to pass `form` prop?',
    );
    errorSpy.mockRestore();
    jest.useRealTimers();
  });

  it('filtering fields by meta', async () => {
    const form = React.createRef<FormRef>();

    const { container } = render(
      <div>
        <Form ref={form}>
          <InfoField name="username" />
          <InfoField name="password" />
          <Field>{() => null}</Field>
        </Form>
      </div>,
    );

    expect(
      form.current?.getFieldsValue(null, meta => {
        expect(Object.keys(meta)).toEqual([
          'touched',
          'validating',
          'errors',
          'warnings',
          'name',
          'validated',
        ]);
        return false;
      }),
    ).toEqual({});

    expect(form.current?.getFieldsValue(null, () => true)).toEqual(form.current?.getFieldsValue());
    expect(form.current?.getFieldsValue(null, meta => meta.touched)).toEqual({});

    await changeValue(getInput(container, 0), 'Bamboo');
    expect(form.current?.getFieldsValue(null, () => true)).toEqual(form.current?.getFieldsValue());
    expect(form.current?.getFieldsValue(null, meta => meta.touched)).toEqual({
      username: 'Bamboo',
    });
    expect(form.current?.getFieldsValue(['username'], meta => meta.touched)).toEqual({
      username: 'Bamboo',
    });
    expect(form.current?.getFieldsValue(['password'], meta => meta.touched)).toEqual({});
  });

  it('should not crash when return value contains target field', async () => {
    const CustomInput: React.FC<any> = ({ value, onChange }) => {
      const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        onChange({ value: e.target.value, target: 'string' });
      };
      return <Input value={value} onChange={onInputChange} />;
    };
    const { container } = render(
      <Form>
        <Field name="user">
          <CustomInput />
        </Field>
      </Form>,
    );
    expect(() => {
      fireEvent.change(container.querySelector('input'), { target: { value: 'Light' } });
    }).not.toThrow();
  });

  it('setFieldsValue for List should work', () => {
    const Demo: React.FC<any> = () => {
      const [form] = useForm();

      const handelReset = () => {
        form.setFieldsValue({
          users: [],
        });
      };

      const initialValues = {
        users: [{ name: '11' }, { name: '22' }],
      };

      return (
        <Form
          form={form}
          initialValues={initialValues}
          name="dynamic_form_nest_item"
          autoComplete="off"
        >
          <Form.List name="users">
            {fields => (
              <>
                {fields.map(({ key, name, ...restField }) => (
                  <Field
                    key={key}
                    {...restField}
                    name={[name, 'name']}
                    rules={[{ required: true, message: 'Missing name' }]}
                  >
                    <Input placeholder="Name" />
                  </Field>
                ))}
              </>
            )}
          </Form.List>
          <Field>
            <button className="reset-btn" onClick={handelReset}>
              reset
            </button>
          </Field>
        </Form>
      );
    };
    const { container } = render(<Demo />);
    expect(container.querySelector<HTMLInputElement>('input')?.value).toBe('11');
    fireEvent.click(container.querySelector('.reset-btn'));
    expect(container.querySelectorAll<HTMLInputElement>('input').length).toBe(0);
  });

  it('setFieldsValue should work for multiple Select', () => {
    const Select: React.FC<any> = ({ value, defaultValue }) => {
      return <div className="select-div">{(value || defaultValue || []).toString()}</div>;
    };

    const Demo: React.FC<any> = () => {
      const [formInstance] = Form.useForm();

      React.useEffect(() => {
        formInstance.setFieldsValue({ selector: ['K1', 'K2'] });
      }, [formInstance]);

      return (
        <Form form={formInstance}>
          <Field initialValue="K1" name="selector">
            <Select />
          </Field>
        </Form>
      );
    };

    const { container } = render(<Demo />);
    expect(container.querySelector('.select-div').textContent).toBe('K1,K2');
  });

  // https://github.com/ant-design/ant-design/issues/34768
  it('remount should not clear current value', () => {
    let refForm: FormInstance | null = null;

    const Demo: React.FC<any> = ({ remount }) => {
      const [form] = Form.useForm();
      refForm = form;
      let node = (
        <Form form={form} initialValues={{ name: 'little' }}>
          <Field name="name">
            <Input />
          </Field>
        </Form>
      );

      if (remount) {
        node = <div>{node}</div>;
      }

      return node;
    };

    const { container, rerender } = render(<Demo />);
    act(() => {
      refForm?.setFieldsValue({ name: 'bamboo' });
    });
    expect(container.querySelector<HTMLInputElement>('input').value).toBe('bamboo');
    rerender(<Demo remount />);
    expect(container.querySelector<HTMLInputElement>('input').value).toBe('bamboo');
  });

  it('setFieldValue', () => {
    const formRef = React.createRef<FormRef>();

    const Demo: React.FC = () => (
      <Form ref={formRef} initialValues={{ list: ['bamboo', 'little', 'light'] }}>
        <Form.List name="list">
          {fields =>
            fields.map(field => (
              <Field {...field} key={field.key}>
                <Input />
              </Field>
            ))
          }
        </Form.List>
        <Field name={['nest', 'target']} initialValue="nested">
          <Input />
        </Field>
      </Form>
    );

    const { container } = render(<Demo />);
    expect(
      Array.from(container.querySelectorAll<HTMLInputElement>('input')).map(input => input?.value),
    ).toEqual(['bamboo', 'little', 'light', 'nested']);

    // Check initial touched state
    expect(formRef.current.isFieldTouched(['list', 1])).toBeFalsy();
    expect(formRef.current.isFieldTouched(['nest', 'target'])).toBeFalsy();

    // Set
    act(() => {
      formRef.current.setFieldValue(['list', 1], 'tiny');
      formRef.current.setFieldValue(['nest', 'target'], 'match');
    });

    expect(
      Array.from(container.querySelectorAll<HTMLInputElement>('input')).map(input => input?.value),
    ).toEqual(['bamboo', 'tiny', 'light', 'match']);

    // Check that setFieldValue DOES set touched to true
    // (setFieldValue internally calls setFields with touched: true)
    expect(formRef.current.isFieldTouched(['list', 1])).toBeTruthy();
    expect(formRef.current.isFieldTouched(['nest', 'target'])).toBeTruthy();

    // Verify other fields remain untouched
    expect(formRef.current.isFieldTouched(['list', 0])).toBeFalsy();
    expect(formRef.current.isFieldTouched(['list', 2])).toBeFalsy();
  });

  it('onMetaChange should only trigger when meta changed', () => {
    const onMetaChange = jest.fn();
    const formRef = React.createRef<FormRef>();

    const Demo: React.FC = () => (
      <Form ref={formRef}>
        <Field onMetaChange={onMetaChange} shouldUpdate={() => false}>
          {() => null}
        </Field>
      </Form>
    );

    render(<Demo />);

    formRef.current?.setFieldsValue({});
    onMetaChange.mockReset();

    // Re-render should not trigger `onMetaChange`
    for (let i = 0; i < 10; i += 1) {
      formRef.current?.setFieldsValue({});
    }

    expect(onMetaChange).toHaveBeenCalledTimes(0);
  });

  describe('set to null value', () => {
    function test(name: string, callback: (form: FormInstance) => void) {
      it(name, async () => {
        const form = React.createRef<FormRef>();

        const { container } = render(
          <div>
            <Form ref={form}>
              <InfoField name={['user', 'name']} initialValue="bamboo" />
            </Form>
          </div>,
        );

        expect(container.querySelector('input').value).toBe('bamboo');
        expect(form.current.getFieldsValue()).toEqual({ user: { name: 'bamboo' } });

        // Set it
        act(() => {
          callback(form.current!);
        });
        expect(form.current.getFieldValue(['user', 'name'])).toBeFalsy();
        expect(container.querySelector('input').value).toBe('');
      });
    }

    test('by setFieldsValue', form => {
      form.setFieldsValue({ user: null });
    });

    test('by setFieldValue', form => {
      form.setFieldValue('user', null);
    });
  });

  it('setFieldValue should always set touched', async () => {
    const EMPTY_VALUES = { light: '', bamboo: [] };
    const formRef = React.createRef<FormRef>();

    const Demo: React.FC = () => (
      <Form ref={formRef} initialValues={EMPTY_VALUES}>
        <Field name="light" rules={[{ required: true }]}>
          <Input />
        </Field>
        <Field name="bamboo" rules={[{ required: true, type: 'array' }]}>
          <Input />
        </Field>
      </Form>
    );

    render(<Demo />);

    await act(async () => {
      await formRef.current?.validateFields().catch(() => {});
    });
    expect(formRef.current?.isFieldTouched('light')).toBeFalsy();
    expect(formRef.current?.isFieldTouched('bamboo')).toBeFalsy();
    expect(formRef.current?.getFieldError('light')).toHaveLength(1);
    expect(formRef.current?.getFieldError('bamboo')).toHaveLength(1);

    act(() => {
      formRef.current?.setFieldsValue(EMPTY_VALUES);
    });
    expect(formRef.current?.isFieldTouched('light')).toBeFalsy();
    expect(formRef.current?.isFieldTouched('bamboo')).toBeFalsy();
    expect(formRef.current?.getFieldError('light')).toHaveLength(1);
    expect(formRef.current?.getFieldError('bamboo')).toHaveLength(1);

    act(() => {
      formRef.current?.setFieldsValue({
        light: 'Bamboo',
        bamboo: ['Light'],
      });
    });
    expect(formRef.current?.isFieldTouched('light')).toBeTruthy();
    expect(formRef.current?.isFieldTouched('bamboo')).toBeTruthy();
    expect(formRef.current?.getFieldError('light')).toHaveLength(0);
    expect(formRef.current?.getFieldError('bamboo')).toHaveLength(0);
  });

  it('setFieldValue should reset errors', async () => {
    const formRef = React.createRef<FormRef>();

    const Demo: React.FC = () => (
      <Form ref={formRef}>
        <Field name="light" rules={[{ validator: () => Promise.reject('No!') }]}>
          <Input />
        </Field>
      </Form>
    );

    render(<Demo />);

    // Mock error first
    await act(async () => {
      await formRef.current?.validateFields().catch(() => {});
    });
    expect(formRef.current?.getFieldError('light')).toHaveLength(1);

    // setFieldValue
    await act(async () => {
      formRef.current?.setFieldValue('light', 'Bamboo');
      await Promise.resolve();
    });
    expect(formRef.current?.getFieldError('light')).toHaveLength(0);
  });
});
