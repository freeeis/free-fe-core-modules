<template>
  <span :class="(Field && Field.AsCheck) ? 'free-field-select' :
    'free-field-select simple-field row'">
    <span v-if="!Field.AsCheck" class="row no-wrap items-center full-width inline-block">
      <span v-if="Field.ReadOnly" class="full-width">
        <span :class="`field-label field-label-readonly ${(Field.Label && Field.Label.trim().length)
          ? '' : 'field-label-empty'} ${Field.Required ? 'required' : ''}`" v-if="Field.Label !== void 0">
          <q-tooltip v-if="Field.Description" anchor="top right">{{ $t(Field.Description) }}</q-tooltip>
          {{ $t(Field.Label) || '' }}
          <span v-if="Field.Required" class="required-mark">*</span>
        </span>
        <span class="readonly-content">
          <span class="prefix" v-if="Field.Info && Field.Info.Prefix">
            {{ Field.Info.Prefix }}
          </span>
          <div v-if="Field.Info && Field.Info.Chip">
            <q-chip v-bind="Field.Info.ChipOptions || {}" v-for="(opt, idx) in readonlyItems || []" :key="idx">
              {{ opt }}
            </q-chip>
          </div>
          <span v-else :style="(Field.Info && Field.Info.Style) ? Field.Info.Style : ''">
            {{ readonlyContent }}
          </span>
          <span class="postfix" v-if="Field.Info && Field.Info.Postfix">{{ Field.Info.Postfix }}</span>
        </span>
      </span>

      <q-select v-else :popup-content-class="`free-field-select-control ${(Field && Field.PopupContentClass) || ''}`" hide-bottom-space
        :modelValue="Field?.EditableInput && editableInputFocused ? null : fieldData.value"
        @update:modelValue="selectChanged" :options="localOptions" option-value="Value" option-label="Label" map-options
        emit-value :label="Field.Placeholder || $t(getModule('core-modules').config['defaultSelectFieldPlaceholder'])"
        :multiple="Field.Multiple" :readonly="Field.ReadOnly" ref="fieldToValid"
        :use-input="Field && (Field.UseInput || (Field.Info?.CanFilter))" @filter="filterFunc"
        :hide-selected="!!Field?.EditableInput && editableInputFocused"
        @focus="beginEditableInput" @blur="endEditableInput" @input-value="editableInputChanged"
        :use-chips="Field && (Field.UseChip || (Field.Info && Field.Info.Chip))" v-bind="inputControlSettings"
        :rules="Field.Rules" :new-value-mode="Field?.NewValueMode ? 'add' : undefined">
        <template v-slot:before>
          <span :class="`field-label ${(Field.Label && Field.Label.trim().length)
            ? '' : 'field-label-empty'} ${Field.Required ? 'required' : ''}`" v-if="Field.Label !== void 0">
            <q-tooltip v-if="Field.Description" anchor="top right">{{ $t(Field.Description) }}</q-tooltip>
            {{ $t(Field.Label) || '' }}
            <span v-if="Field.Required" class="required-mark">*</span>
          </span>
        </template>

        <template v-if="Field?.EditableInput" v-slot:selected>
          <span class="ellipsis">{{ fieldData.value }}</span>
        </template>

        <template v-slot:option="scope">
          <q-item v-bind="scope.itemProps || {}" v-on="scope.itemEvents || {}">
            <q-item-section avatar v-if="scope.opt.Icon">
              <e-icon :name="scope.opt.Icon" />
            </q-item-section>

            <q-item-section>
              <q-item-label v-dompurify-html="scope.opt.Label" />
              <q-tooltip v-if="scope.opt.Tooltip">
                {{ scope.opt.Tooltip }}
              </q-tooltip>
              <!-- <q-item-label caption v-if="scope.opt.Description" class="ellipsis">
                {{ scope.opt.Description }}
              </q-item-label> -->
            </q-item-section>
          </q-item>
        </template>
      </q-select>
      <slot name="warning"></slot>
      <div v-if="selectedOptionsExtra.length">
        <free-field
          @click.stop
          @keydown.stop
          @keypress.stop
          @keyup.stop
          @input="(f, v) => innerExtraFieldInput(f || fld, v)"
          v-for="(fld, idx) in selectedOptionsExtra" :key="idx"
          :Field="{...fld, ReadOnly: Field.ReadOnly || fld?.ReadOnly}"
          :values="values"
          ref="fieldToValid">
        </free-field>
      </div>
    </span>
    <span v-else class="free-field-select-ascheck row items-start no-wrap">
      <span :class="`field-label ${(Field.Label && Field.Label.trim().length)
        ? '' : 'field-label-empty'} ${Field.Required ? 'required' : ''}`" v-if="Field.Label !== void 0">
        <q-tooltip v-if="Field.Description" anchor="top right">{{ $t(Field.Description) }}</q-tooltip>
        {{ $t(Field.Label) || '' }}
        <span v-if="Field.Required" class="required-mark">*</span>
      </span>
      <span class="column items-start no-wrap">
        <div>
          <slot name="warning"></slot>
        </div>
        <div class="checkbox-list row" :class="hasError ? 'free-field--error' : ''">

          <div class="free-field--error-tag" v-if="hasError">
            <e-icon name="error"></e-icon>
          </div>

          <div
            class="option-item"
            :class="{
              padding: option.opt?.PaddingLeft,
            }"
            v-for="(option, index) in Field.Options"
            :key="index" >

            <div
              class="just-a-label"
              v-if="option.opt?.asLabel">{{ option.Label }}</div>

            <q-checkbox
              v-else
              :class="{
                checked: checked.includes(option.Value),
                'with-inner-extra': option.InnerExtra?.length,
              }"
              hide-bottom-space
              :label="option.Label || ''"
              v-model="checked"
              :val="option.Value"
              :disable="Field.ReadOnly"
              @update:modelValue="checkChanged(option.Value, $event)"
              :checked-icon="checkedIcon(option)">
              <q-tooltip v-if="option.opt?.Tooltip" anchor="bottom middle">
                {{ $t(option.opt.Tooltip) || '' }}
              </q-tooltip>
              <div class="option-inner-extra"
                v-if="optionSelected(option) && option.InnerExtra?.length">
                <free-field
                  @click.stop
                  @keydown.stop
                  @keypress.stop
                  @keyup.stop
                  @input="(f, v) => innerExtraFieldInput(f || fld, v)"
                  v-for="(fld, idx) in option.InnerExtra || []" :key="idx"
                  :Field="{...fld, ReadOnly: Field.ReadOnly || fld?.ReadOnly}"
                  :values="values"
                  ref="fieldToValid">
                </free-field>
              </div>
            </q-checkbox>
          </div>
        </div>
      </span>
    </span>
  </span>
</template>

<script>
import { ref, computed, defineComponent, getCurrentInstance, watchEffect } from 'vue';
import { useFreeField, freeFieldProps } from '../composible/useFreeField.js';
import { useFormValidator} from '../../composible/useFormValidator.js';

const NUM_ICONS = [
  '①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩',
  '⑪', '⑫', '⑬', '⑭', '⑮','⑯','⑰','⑱','⑲','⑳',
  '㉑','㉒','㉓','㉔','㉕','㉖','㉗','㉘','㉙','㉚',
  '㉛','㉜','㉝','㉞','㉟','㊱','㊲','㊳','㊴','㊵',
  '㊶','㊷','㊸','㊹','㊺','㊻','㊼','㊽','㊾','㊿'];

export default defineComponent({
  name: 'InputFieldSelect',
  valueToString(value, Field) {
    if (!Array.isArray(Field?.Options)) {
      return value;
    }

    let valueList;
    if (Field.Multiple) {
      if (Array.isArray(value)) {
        valueList = value;
      } else if (typeof value === 'string') {
        valueList = value.split(',');
      }
    } else {
      valueList = [value];
    }

    return (valueList || []).map((item) => {
      const option = Field.Options.find((opt) => opt.Value === item);
      return option ? (option.Label || item) : item;
    }).join(',');
  },
  props: {
    ...freeFieldProps,
  },
  emits:['input'],
  fieldInfo: {
    Category: 'Simple',
    Label: '选择',
    Value: 'Select',
    Description: '',
    Extra: [
      {
        Type: 'String',
        Label: '前缀',
        Name: 'Info.Prefix',
      },
      {
        Type: 'String',
        Label: '后缀',
        Name: 'Info.Postfix',
      },
      {
        Type: 'String',
        Label: '只读分隔符',
        Name: 'Info.Separator',
        Placeholder: '默认逗号,',
      },
      {
        Type: 'Check',
        Label: '展开单选',
        Name: 'AsRadio',
      },
      {
        Type: 'Check',
        Label: '展开勾选',
        Name: 'AsCheck',
      },
      {
        Type: 'Check',
        Label: '可多选',
        Name: 'Multiple',
      },
      {
        Type: 'Check',
        Label: '显示为顺序号',
        Name: 'Info.AsOrderNumber',
      },
      {
        Type: 'Check',
        Label: '显示为碎屑',
        Name: 'Info.Chip',
      },
      {
        Type: 'Check',
        Label: '可筛选',
        Name: 'Info.CanFilter',
      },
      {
        Type: 'String',
        Name: 'Info.Url',
        Label: '获取选项的url',
      },
      {
        Type: 'String',
        Name: 'Info.Params',
        Label: '获取选项的参数字段',
        Placeholder: '逗号分割多个参数字段名',
      },
      {
        Type: 'String',
        Name: 'Info.TriggerTo',
        Label: '选择后激活字段',
        Placeholder: '逗号分割多个参数字段名',
      },
      {
        Type: 'DynamicList',
        Label: '选项',
        Name: 'Options',
        ValueType: 'array', // 明确Options是数组
        Options: {
          Columns: [
            {
              Label: 'Label',
              Name: 'Label',
            },
            {
              Label: 'Value',
              Name: 'Value',
            },
            {
              Label: 'Tooltip',
              Name: 'opt.Tooltip',
            },
            {
              Label: 'Extra',
              Name: 'Extra',
              Type: 'FieldList',
              Options: {
                Columns: [
                  {
                    Label: '#',
                    Name: 'Index',
                    sortable: true,
                  },
                  {
                    Label: '名称',
                    Name: 'Name',
                    style: 'max-width: 200px;',
                    sortable: true,
                  },
                  {
                    Label: '标题',
                    Name: 'Label',
                    style: 'max-width: 200px;',
                    sortable: true,
                  },
                ],
              },
            },
            {
              Label: 'InnerExtra',
              Name: 'InnerExtra',
              Type: 'FieldList',
              Options: {
                Columns: [
                  {
                    Label: '#',
                    Name: 'Index',
                    sortable: true,
                  },
                  {
                    Label: '名称',
                    Name: 'Name',
                    style: 'max-width: 200px;',
                    sortable: true,
                  },
                  {
                    Label: '标题',
                    Name: 'Label',
                    style: 'max-width: 200px;',
                    sortable: true,
                  },
                ],
              },
            },
          ],
        },
      },
    ],
  },
  setup(props, { emit, expose }) {
    if (!props.Field) return () => null;

    const { proxy:vm } = getCurrentInstance();

    const {
      fieldData,
      getFieldData,
      setFieldData,
      valueToString: fieldValueToString,
      inputControlSettings,
    } = useFreeField(props);

    const hasError = ref(false);
    const checked = ref([]);
    const dependencies = ref({});
    const selectOptions = ref([]);
    const editableInputFocused = ref(false);
    const editableInputValue = ref('');
    let suppressEditableInput = false;

    watchEffect(() => {
      if (Array.isArray(props.Field.Options)) {
        selectOptions.value = props.Field.Options;
      }
    });

    // 只读时展示的分隔符，默认逗号
    const readonlySeparator = computed(() => {
      const sep = props.Field?.Info?.Separator;
      return (sep === void 0 || sep === null) ? ',' : `${sep}`;
    });

    // 只读时展示的选项文本列表
    const readonlyItems = computed(() => {
      const Field = props.Field;
      const value = fieldData.value;

      if (!Array.isArray(Field?.Options)) {
        return (value === void 0 || value === null || value === '') ? [] : [value];
      }

      let valueList;
      if (Field.Multiple) {
        if (Array.isArray(value)) {
          valueList = value;
        } else if (typeof value === 'string') {
          valueList = value.split(',');
        } else {
          valueList = [];
        }
      } else {
        valueList = (value === void 0 || value === null || value === '') ? [] : [value];
      }

      return (valueList || []).map((item) => {
        const option = Field.Options.find((opt) => `${opt?.Value}` === `${item}`);
        return option ? (option.Label || item) : item;
      });
    });

    const readonlyContent = computed(() => readonlyItems.value.join(readonlySeparator.value));

    const checkedIcon = computed(() => {
      // only when ascheck and multiple and as order number
      if (props.Field?.AsCheck && props.Field?.Multiple && props.Field?.Info?.AsOrderNumber) {
        return (opt) => {
          if (!opt?.Value) return undefined;

          const idx = (checked.value || []).findIndex((v) => v === opt.Value);

          if (idx >= 0 && idx < NUM_ICONS.length) {
            return NUM_ICONS[idx];
          }

          return undefined;
        };
      }

      return () => undefined;
    });


    // fieldData 中保存的是以 ',' 分隔的字符串，这里还原为选项的原始 Value（保持类型一致）
    const toOptionValues = (tokens) => {
      const opts = props.Field.Options || [];
      return (tokens || []).map((t) => {
        const hit = opts.find((o) => o && o.Value !== void 0 && `${o.Value}` === `${t}`);
        return hit ? hit.Value : t;
      });
    };

    watchEffect(() => {
      if (props.Field.AsCheck) {
        if (fieldData.value) {
          checked.value = toOptionValues(`${fieldData.value}`.split(','));
        } else {
          checked.value = [];
        }
      }
    });

    const selfValidate = () => {
      const isValid = checked.value && checked.value.length > 0;
      hasError.value = !isValid;
      return isValid;
    };

    const { validate } = useFormValidator('fieldToValid');

    if (props.Field.AsCheck && props.Field.Required) {
      expose ({
        validate,
        selfValidate,
        valueToString: fieldValueToString,
      })
    } else {
      expose ({
        validate,
        valueToString: fieldValueToString,
      })
    }

    const selectChanged = (v) => {
      selfValidate();
      suppressEditableInput = !!props.Field?.EditableInput;
      editableInputFocused.value = !!props.Field?.EditableInput;
      editableInputValue.value = String(v ?? '');
      setFieldData(v, emit);
      if (suppressEditableInput) {
        vm.$nextTick(() => {
          vm.$refs.fieldToValid?.updateInputValue?.(editableInputValue.value, false);
          suppressEditableInput = false;
        });
      }
    };

    const editableInputChanged = (value) => {
      if (!props.Field?.EditableInput || !editableInputFocused.value || suppressEditableInput) return;
      editableInputValue.value = value;
    };

    const beginEditableInput = () => {
      if (!props.Field?.EditableInput) return;
      editableInputFocused.value = true;
      editableInputValue.value = String(fieldData.value ?? '');
      vm.$nextTick(() => {
        vm.$refs.fieldToValid?.updateInputValue?.(editableInputValue.value, false);
        vm.$refs.fieldToValid?.showPopup?.();
      });
    };

    const endEditableInput = () => {
      if (!editableInputFocused.value || suppressEditableInput) return;
      editableInputFocused.value = false;
      if (editableInputValue.value !== fieldData.value) {
        setFieldData(editableInputValue.value, emit);
      }
    };

    const optionSelected = (option) => {
      if (!option || option.Value === void 0) return false;
      return (checked.value || []).map((x) => `${x}`).indexOf(`${option.Value}`) >= 0;
    };

    const checkChanged = (v, newChecked) => {
      // 以本次交互产生的勾选值为准，不依赖 v-model 与 @update:modelValue 的执行顺序
      let cur = Array.isArray(newChecked)
        ? [...newChecked]
        : [...(checked.value || [])];

      if (!props.Field.Multiple && cur.length > 1) {
        // 单选：只保留当前点击的选项
        cur = [v];
      }

      checked.value = [...cur];

      // selfValidate 依据 checked 判断必填，需在 checked 更新之后调用
      selfValidate();

      setFieldData(cur.join(','), emit);
    };

    const apiCall = () => {
      if (!props.Field.Info?.Url) {
        return;
      }

      const paramObj = {};
      let params = props.Field.Info.Params || '';
      if (params.length > 0) {
        if (typeof params === 'string') {
          params = params.split(',');
        }
        for (let i = 0; i < params.length; i += 1) {
          const param = params[i];

          if (param) {
            paramObj[param] = getFieldData(param);
            dependencies.value[param] = getFieldData(param);
          }
        }
      }

      vm.postRequest(props.Field.Info.Url, paramObj).then((d) => {
        if (d && d.msg === 'OK') {
          if (d.data && d.data.options) {
            selectOptions.value = d.data.options;
            if (d.data.options.findIndex((o) => o.Value === fieldData.value) < 0) {
              setFieldData(undefined, emit);
            }
          } else {
            selectOptions.value = [];
          }
        }
      });
    };

    watchEffect(() => {
      if (!props.Field.Info?.Url || !props.values) return;

      const params = props.Field.Info?.Params || '';
      if (params) {
        const paramList = typeof params === 'string' ? params.split(',') : params;

        for (let i = 0; i < paramList.length; i += 1) {
          if (getFieldData(paramList[i]) !== Object.nestValue(dependencies.value, paramList[i])) {
            // changed
            apiCall();
            return;
          }
        }
      }
    });

    const localOptions = ref(props.Field.Options || []);

    const selectedOptionsExtra = computed(() => {
      let opts = [];
      if (fieldData.value) {
        if (props.Field.Multiple) {
          const vals = Array.isArray(fieldData.value) ? fieldData.value : (`${fieldData.value}`).split(',');
          opts = (localOptions.value || []).filter((opt) => vals.indexOf(opt.Value) >= 0);
        }

        opts = (localOptions.value || []).filter((opt) => opt.Value === fieldData.value);
      }

      return opts.map((opt) => opt.Extra).flat().filter((f) => f?.Name || f?.Label);
    });


    return {
      fieldData,
      setFieldData,
      localOptions,
      selectedOptionsExtra,
      optionSelected,

      hasError,
      checked,
      dependencies,
      editableInputFocused,
      editableInputValue,

      selectOptions,

      readonlyContent,
      checkedIcon,

      selectChanged,
      beginEditableInput,
      endEditableInput,
      editableInputChanged,
      checkChanged,
      inputControlSettings,

      valueToString: fieldValueToString,

      filterFunc: (val, update) => {
        if (val === '') {
          update(() => {
            localOptions.value = props.Field.Options || [];
          })
          return;
        }

        update(() => {
          const needle = val.toLowerCase();

          localOptions.value = (props.Field.Options || []).filter(opt => {
            return `${opt.Label || opt.Value || opt}`.toLowerCase().indexOf(needle) > -1
              || `${opt.SearchText || ''}`.toLowerCase().indexOf(needle) > -1;
          });
        })
      },

      innerExtraFieldInput: (fld, value) => {
        selfValidate();
        // 写入共享 values，并向上传递内层字段本身，
        // 使父级把内层字段名登记为已变更字段并持久化。
        if (fld && fld.Name) {
          Object.setValue(props.values, fld.Name, value);
        }
        emit('input', value, fld);
      },
    };
  },
});
</script>

<style lang="scss" scoped>
.free-field-select {
  .free-field-select-ascheck {
    .field-label {
      line-height: 40px;
    }
  }
}
</style>

<style lang="sass">
.free-field-select
  .q-field__native
    white-space: nowrap
    &>span
      white-space: nowrap
      overflow: hidden
  .checkbox-list
    position: relative
    margin-left: 12px
    &.free-field--error
      padding-right: 24px
</style>
