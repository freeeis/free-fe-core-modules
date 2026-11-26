<template>
  <div class="free-field-mixed-table row">
    <span
      :class="`field-label ${(Field.Label && Field.Label.trim().length)
        ? '' : 'field-label-empty'} ${Field.Required ? 'required' : ''}`"
      v-if="Field.Label !== void 0"
    >
      <q-tooltip
        v-if="Field.Description"
        anchor="top right"
      >{{Field.Description}}</q-tooltip>
      {{Field.Label || ''}}
      <span
        v-if="Field.Required"
        class="required-mark"
      >*</span>
    </span>
    <q-banner
      v-if="hasInvalidRows"
      dense
      class="q-ma-xs col-12 bg-negative text-white"
    >
      表格配置无效：Options.Rows 必须是数组，请清理该字段配置后重试。
    </q-banner>
    <q-table
      v-else
      class="q-ma-xs col"
      :rows="[{}]"
      :columns="columns"
      row-key="auto__index"
      hide-header
      :hide-bottom="!summaryContent"
      separator="cell"
      :pagination="{rowsPerPage:100000}"
    >
      <template
        v-slot:top
        v-if="Field && Field.Warning"
      >
        <slot name="warning"></slot>
      </template>
      <template v-slot:body>
        <q-tr
          v-for="(r,index) in localRows"
          :key="index"
          :class="((index || 0) % 2) ? 'row-zebra-odd' : 'row-zebra-even'"
        >
          <q-td
            v-for="(rk, rkIndex) in rowCells(r)"
            :key="rkIndex"
            :rowspan="r[rk].rowspan"
            :colspan="r[rk].colspan"
            class="items-center justify-center"
          >
            <span
              v-if="r[rk].List && r[rk].List.length > 1"
              class="full-width full-height"
            >
              <free-field
                v-for="(f,fIndex) in r[rk].List"
                :key="fIndex"
                :Field="{...f, ReadOnly: Field.ReadOnly || f.ReadOnly}"
                :values="fieldData.value"
                @input="cellChanged(f)"
                ref="fieldsToValid"
              ></free-field>
            </span>
            <span
              v-else-if="r[rk].List && r[rk].List[0]"
              class="full-width full-height"
            >
              <free-field
                :Field="{...r[rk].List[0], ReadOnly: Field.ReadOnly || r[rk].List[0].ReadOnly}"
                :values="fieldData.value"
                @input="cellChanged(r[rk].List[0])"
                borderless
                ref="fieldToValid"
              ></free-field>
            </span>
          </q-td>
        </q-tr>
      </template>

      <template
        v-slot:bottom
      >
        <q-tr class="summary-tr">
          <q-td
            colspan="100%"
            class="text-right summary-td"
          >{{summaryContent}}
          </q-td>
        </q-tr>
      </template>
    </q-table>
  </div>
</template>

<script>
import { computed, defineComponent, getCurrentInstance } from 'vue';
import { useFreeField, freeFieldProps } from '../composible/useFreeField';
import { useFormValidator} from '../../composible/useFormValidator';
import MixedTableDesigner from './MixedTableDesigner.vue';

export default defineComponent({
  name: 'InputFieldMixedTable',
  emits:['input'],
  fieldInfo: {
    Category: 'Table',
    Label: '自由表格',
    Value: 'MixedTable',
    nesting: [{
      path: 'Options.Rows.*.*.List',
      label: '子字段',
      wildcards: [
        { label: '行', fallback: 'ordinal', append: true, appendLabel: '新增行', removable: true },
        { label: '列', fallback: 'ordinal', countPath: 'Options.ColumnNumber' },
      ],
    }],
    designer: MixedTableDesigner,
    Extra: [
      {
        Type: 'Number',
        Name: 'Options.ColumnNumber',
        Label: '列数',
      },
      {
        Type: 'String',
        Label: '统计信息模板',
        Name: 'Options.Summary.Pattern',
      },
      {
        Type: 'Number',
        Label: '统计信息保留位数',
        Name: 'Options.Summary.Digits',
        Default: 2,
      },
      {
        Type: 'DynamicList',
        Label: '统计信息字段',
        Name: 'Options.Summary.Fields',
        Options: {
          Columns: [
            {
              Label: '字段',
              Name: 'Field',
            },
          ],
        },
      },
    ],
    Description: '',
    onOptionsChanged: (editor, d, opt) => {
      if (!editor || !d || !opt) return;

      d.Options = d.Options || {};
      if (d.Options.Rows === undefined) d.Options.Rows = [];
      if (!Array.isArray(d.Options.Rows)) return;

      const columnCount = Math.max(0, Number(d.Options.ColumnNumber) || 0);
      const rowColNumbers = [];
      for (let i = 0; i < d.Options.Rows.length; i += 1) {
          d.Options.Rows[i] = d.Options.Rows[i] || {};

          // set data row index
          if (d.Options.Rows[i].auto__index === void 0) {
            d.Options.Rows[i].auto__index = `${i + 1}`;
          }

          // limit rowspan and colspan
          if (typeof rowColNumbers[i] === 'undefined') {
            rowColNumbers[i] = columnCount;
          } else {
            rowColNumbers[i] += columnCount;
          }

          for (let j = 0; j < rowColNumbers[i]; j += 1) {
            // col span
            d.Options.Rows[i][j] = d.Options.Rows[i][j] || {};
            let colSpan = d.Options.Rows[i][j].colspan || 1;
            colSpan = colSpan || 1;
            if (colSpan > rowColNumbers[i] - j) {
              colSpan = rowColNumbers[i] - j;
              d.Options.Rows[i][j].colspan = rowColNumbers[i] - j;
            }

            rowColNumbers[i] -= colSpan - 1;

            // row span
            let rowSpan = d.Options.Rows[i][j].rowspan || 1;
            rowSpan = rowSpan || 1;
            if (rowSpan > d.Options.Rows.length - i) {
              rowSpan = d.Options.Rows.length - i;
              d.Options.Rows[i][j].rowspan = d.Options.Rows.length - i;
            }
            for (let k = 1; k < rowSpan; k += 1) {
              if (typeof rowColNumbers[i + k] === 'undefined') {
                rowColNumbers[i + k] = 0;
              }
              rowColNumbers[i + k] -= colSpan;
            }
          }
        }

        for (let i = 0; i < d.Options.Rows.length; i += 1) {
          // this.data.Options.Rows[i].rowSize = rowColNumbers[i];
          // remove extra cells according to the span
          const auto__index = d.Options.Rows[i].auto__index;
          const newRow = { rowSize: rowColNumbers[i], auto__index };
          for (let j = 0; j < rowColNumbers[i]; j += 1) {
            newRow[j] = d.Options.Rows[i][j];
          }
          // this.data.Options.Rows[i] = newRow;
          //editor.$set(d.Options.Rows, i, newRow);
          d.Options.Rows[i] = newRow;
        }
    },
  },
  props: {
    ...freeFieldProps,
  },
  setup(props, { emit, expose }) {
    if (!props.Field) return () => null;

    const { proxy: vm } = getCurrentInstance();
    const { fieldData, setFieldData } = useFreeField(props);

    const rowCells = (r) => {
      if (!r) return [];
      return Object.keys(r).filter(
        (rkk) => {
          if (!rkk) return false;

          return !isNaN(Number(rkk)) && Number(rkk) < r.rowSize;
        },
      );
    };

    const isFieldVisible = (field) => {
      if (!field) return false;

      if (field.Info?.ShowWhen) {
        const funcStr = `
        (data) => {
          return ${field.Info.ShowWhen};
        }
        `;

        let showWhen;
        try {
          showWhen = eval(funcStr);
        } catch (ex) {
          console.error(ex);
          return false;
        }

        if (typeof showWhen !== 'function' || !showWhen(fieldData.value)) {
          return false;
        }
      }

      if (field.Hidden && field.Info?.HideWhenUndefined) {
        const checkField = field.Info.HideWhenUndefinedField || field.Name;
        if (checkField) {
          const fieldNames = checkField.split(',');
          for (const fieldName of fieldNames) {
            const value = Object.nestValue(vm.data, fieldName.trim());
            if (typeof value === 'undefined') return false;

            if (field.Info.IncludeEmptyObject) {
              return Object.hasValue(value);
            }
          }
          return true;
        }
      }

      return !field.Hidden;
    };

    const columns = computed(() => {
      const rows = props.Field.Options?.Rows;
      if (!Array.isArray(rows)) return [];

      let cols = 0;
      for (let i = 0; i < rows.length; i += 1) {
        const r = rows[i];

        for (let j = 0; j < Object.keys(r).length; j += 1) {
          const rk = Number(Object.keys(r)[j]);
          if (rk > cols) cols = rk;

          // sort list
          if (r[rk] && r[rk].List && r[rk].List.length > 1) {
            r[rk].List = (r[rk].List || []).sort((a, b) => a.Index - b.Index);
          }
        }
      }

      const ret = [];
      for (let i = 0; i <= cols; i += 1) {
        ret.push({});
      }

      return ret;
    })

    const summaryContent = computed(() => {
      if (
        !fieldData.value
        || !props.Field.Options?.Summary?.Pattern
      ) {
        return '';
      }
      let summaryText = props.Field.Options.Summary.Pattern;

      for (let i = 0; i < props.Field.Options.Summary.Fields.length; i += 1) {
        const sf = props.Field.Options.Summary.Fields[i];
        const fList = (sf || '').Field.split(',');
        let vi = 0;
        for (let j = 0; j < fList.length; j += 1) {
          const ff = fList[j];

          vi += Number(Object.nestValue(fieldData.value, ff.trim())) || 0;
        }

        // round vi
        vi = vi.toFixed(
          props.Field.Options?.Summary?.Digits || 2,
        );

        summaryText = summaryText.replace(`$\{${i + 1}}`, vi);
      }
      return summaryText;
    });

    const { validate } = useFormValidator('fieldsToValid', 'fieldToValid');
    expose({
      validate,
    });

    return {
      fieldData,
      setFieldData,

      rowCells,
      columns,
      summaryContent,
      hasInvalidRows: computed(() => {
        const rows = props.Field?.Options?.Rows;
        return rows !== undefined && !Array.isArray(rows);
      }),

      cellChanged: (field) => {
        setFieldData(fieldData.value);
        emit('input', fieldData.value, field || props.Field);
      },
      localRows: computed(() => {
        const rows = props.Field?.Options?.Rows;
        if (!Array.isArray(rows)) return [];
        return [...rows]
          .filter((row) => rowCells(row).some((cellKey) => {
            const list = row[cellKey]?.List;
            return Array.isArray(list) && list.some(isFieldVisible);
          }))
          .sort((a, b) => (Number(a.auto__index) || 0) - (Number(b.auto__index) || 0));
      }),
    }
  },
});
</script>
