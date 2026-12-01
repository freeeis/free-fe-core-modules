import { defineComponent, h, computed, getCurrentInstance } from 'vue';
import { useFreeField, freeFieldProps } from '../composible/useFreeField';
import { QInput } from 'quasar';
import ReadonlyContent from '../composible/readonlyContent';
import freeFieldLabel from '../composible/freeFieldLabel';
import { useFormValidator} from '../../composible/useFormValidator';

export default defineComponent({
  name: 'InputFieldString',
  fieldInfo: {
    Category: 'Simple',
    Label: '字符串',
    Value: 'String',
    Extra: [
      {
        Type: 'String',
        Label: '前缀',
        Name: 'Options.Prefix',
      },
      {
        Type: 'String',
        Label: '后缀',
        Name: 'Options.Postfix',
      },
      {
        Type: 'String',
        Label: '最小值',
        Name: 'MinValue',
      },
      {
        Type: 'String',
        Label: '最大值',
        Name: 'MaxValue',
      },
      {
        Type: 'Number',
        Label: '最大长度',
        Name: 'Options.MaxLength',
      },
      {
        Type: 'Labels',
        Label: '类型检查',
        Name: 'rules',
      },
    ],
    Description: '',
    demoField: [{
      Type: 'Category',
      Label: '测试一下字符串',
    },{
      Type: 'String',
      Name: 'MyName',
    }],
    demoData: {
      MyName: 'Tom'
    },
  },
  props: {
    ...freeFieldProps,
  },
  emits: ['input'],
  setup(props, { emit, slots, expose, attrs }){
    if (!props.Field) return {};

    const { proxy:vm } = getCurrentInstance();
    const { fieldData, setFieldData, inputControlSettings } = useFreeField(props);

    const readonlyNode = () => h(ReadonlyContent, {
      Field: props.Field,
      Content: fieldData.value,
    });

    const before = () => h(freeFieldLabel, {
      Field: props.Field,
    });

    const prepend = () => slots.prepend ? slots.prepend() : h('span',{
      class: 'prefix',
    }, props.Field.Options?.Prefix);

    const append = () => slots.append ? slots.append() : h('span',{
      class: 'postfix',
    }, props.Field.Options?.Postfix);

    // 只在真的有内容时才提供 prepend/append 槽。
    // 槽一旦存在，Quasar 就会渲染 q-field__prepend/q-field__append 容器；
    // 而 q-field__prepend 没有 :empty 规则，空容器也会占掉 12px 间距。
    const inputSlots = computed(() => {
      const result = { before };

      if (slots.prepend || props.Field.Options?.Prefix) {
        result.prepend = prepend;
      }
      if (slots.append || props.Field.Options?.Postfix) {
        result.append = append;
      }

      return result;
    });

    const inputNode = computed(() => h(QInput, {
      maxlength: props.Field.Options?.MaxLength,
      autocomplete: 'off',
      // bottomSlots: true,
      hideBottomSpace: true,
      readonly: props.Field?.ReadOnly,

      ...inputControlSettings.value,

      placeholder: props.Field?.Placeholder || attrs.placeholder || vm.$t(vm.getModule('core-modules').config['defaultInputFieldPlaceholder']),

      class: 'full-width',
      style: props.Field.Info?.Style,

      rules: props.Field.Rules,

      modelValue: fieldData.value,
      'onUpdate:modelValue': (v) => {
        setFieldData(v, emit);
      },
    }, inputSlots.value));

    const { validate } = useFormValidator(inputNode.value);
    expose({
      validate,
    })

    return () => h('div', {
      class: 'simple-field free-field-string row items-center no-wrap',
    }, [
      props.Field.ReadOnly ? readonlyNode() : inputNode.value,
      slots.warning && slots.warning(),
    ]);
  },
});
