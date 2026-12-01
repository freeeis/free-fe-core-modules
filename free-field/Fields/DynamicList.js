import { ref, defineComponent, h, computed, watchEffect, toRaw } from 'vue';
import { QTable, QTh, QTd, QTr, QIcon } from 'quasar';
import { useFreeField, freeFieldProps } from '../composible/useFreeField';
import freeFieldLabel from '../composible/freeFieldLabel';
import FreeField from '../composible/fieldWrapper';

// 序号列（只读、渲染层派生、不写入行数据）的列名
const ORDINAL_COL_NAME = '__ordinal__';

export default defineComponent({
  name: 'InputFieldDynamicList',
  fieldInfo: {
    Category: 'Table',
    Label: '动态列表',
    Value: 'DynamicList',
    nesting: [{
      path: 'Options.Columns.*.List',
      label: '子字段',
      wildcards: [{ label: '列', valuePath: 'Label', fallback: 'ordinal' }],
    }],
    demoField: {
      Name: 'demo',
      Label: '动态列表标签',
      Options: {
        Columns: [{
          Label: '第一列',
          List: [{
            Name: 'CA',
            Placeholder: '请填写',
            Type: 'Number',
            Options: { MaxLength: 4 },
          }],
        }, {
          Label: '第二列',
          List: [{
            Name: 'CB',
            Type: 'String',
          }],
        }],
        Default: [{ }],
      },
    },
    demoData: [{
      CA: 'AA',
      CB: 'BB',
    }],
    Extra: [
      {
        Type: 'DynamicList',
        Label: '列',
        Name: 'Options.Columns',
        Options: {
          Columns: [
            {
              Label: 'Label',
              Name: 'Label',
            },
            {
              Label: 'Name',
              Name: 'Name',
              required: true,
            },
            {
              Label: 'Fields',
              Name: 'List',
              Type: 'FieldList',
              Options: {
                Columns: [
                  {
                    Label: '#',
                    Name: 'Index',
                    sortable: true,
                  },
                  {
                    Label: '类型',
                    Name: 'Type',
                    style: 'max-width: 120px;',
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
      {
        Type: 'DynamicList',
        Label: '默认内容',
        Name: 'Options.Default',
        Options: {
        },
      },
      {
        Type: 'Number',
        Label: '最少行数',
        Name: 'Options.MinRows',
      },
      {
        Type: 'Number',
        Label: '最大行数',
        Name: 'Options.MaxRows',
      },
      {
        Type: 'Boolean',
        Label: '可调整顺序',
        Name: 'Options.Sortable',
        Default: true
      },
      {
        Type: 'Boolean',
        Label: '不可添加',
        Name: 'Options.HideAdd',
      },
      {
        Type: 'Boolean',
        Label: '不可删除',
        Name: 'Options.HideRemove',
      },
      {
        Type: 'Boolean',
        Label: '显示序号列',
        Name: 'Options.ShowOrdinal',
      },
      {
        Type: 'String',
        Label: '序号列标题',
        Name: 'Options.OrdinalLabel',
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
            {
              Label: '统计方式',
              Name: 'Way',
              Type: 'Select',
              Options: [
                {
                  Label: '计数',
                  Value: 'count',
                },
                {
                  Label: '合计',
                  Value: 'sum',
                },
              ],
            },
          ],
        },
      },
    ],
    Description: '',
    onOptionsChanged: (editor, d, opt) => {
      if (!editor || !d || !opt || !opt.Extra) return;

      d.Options = d.Options || {};
      const theDefault = opt.Extra.find((ex) => ex.Name === 'Options.Default');
      if (theDefault) {
        //editor.$set(
        //  theDefault.Options,
        //  'Columns',
        //  d.Options.Columns,
        //);
        theDefault.Options.Columns = d.Options.Columns;
      }
    },
  },
  props: {
    ...freeFieldProps,
    readonly: { type: Boolean, default: false },
    selection: { type: String, default: 'none' },
  },
  emits: ['input', 'add', 'delete'],
  setup(props, { emit, slots, expose }){
    if (!props.Field) {
      return () => null;
    }

    const { fieldData, setFieldData } = useFreeField(props);

    const tableData = ref([]);
    const tablePagination = ref({ rowsPerPage: 100000 });
    const tableRowByRaw = new WeakMap();
    const reactiveRowByTableRow = new WeakMap();
    const toTableRow = (row) => {
      if (!row || typeof row !== 'object') return row;

      const rawRow = toRaw(row);
      let tableRow = tableRowByRaw.get(rawRow);
      if (!tableRow) {
        tableRow = new Proxy(rawRow, {
          get(target, key, receiver) {
            const sortColumn = activeSortColumn.value;
            const sortField = sortColumn?.field;
            const value = Reflect.get(target, key, receiver);
            const shouldTrack = key === 'auto__index'
              || key === 'rowSize'
              || key === sortField
              || typeof sortField === 'function'
              || (value !== null && typeof value === 'object');

            return shouldTrack ? row[key] : value;
          },
        });
        tableRowByRaw.set(rawRow, tableRow);
      }

      reactiveRowByTableRow.set(tableRow, row);
      return tableRow;
    };

    const tableRows = computed((previous) => {
      const next = (tableData.value || []).map(toTableRow);
      // 自定义列回调或插槽可能读取整行，保留其原有刷新行为。
      if (previous && next.length === previous.length &&
        !slots['body-actions'] && !slots['header-actions'] &&
        !columns.value.some((col) => ['format', 'sort', 'rawSort', 'style', 'classes']
          .some((key) => typeof col[key] === 'function')) &&
        next.every((row, index) => row === previous[index])) {
        return previous;
      }
      return next;
    });
    const selected = ref([]);

    const getSizedData = (d) => {
      const dd = [];
      const sourceData = d ?? props.Field.Options?.Default;
      if (sourceData) {
        for (let i = 0; i < sourceData.length; i += 1) {
          const fd = sourceData[i];

          dd[i] = fd;
          if (fd.rowSize !== void 0) {
            Object.keys(dd[i]).forEach((ddk) => {
              if (Number(ddk) && Number(ddk) > fd.rowSize) {
                delete dd[i][ddk];
              }
            });
          }
        }

        if (props.Field.Options?.MinRows) {
          for (let i = sourceData.length; i < props.Field.Options?.MinRows; i += 1) {
            dd.push({});
          }
        }
      }

      if (props.Field.Options?.MaxRows) dd.splice(props.Field.Options?.MaxRows);

      return dd;
    };

    // “#”序号列（Options.Sortable 打开时自动追加）里的顺序号决定行的先后。
    // 仅在数据加载时按顺序号排一次：用户改动后不再重排（改完不变），
    // 等下次重新加载数据才会按新的顺序号排列（刷新才变）。

    // “#”列对应的数据字段名：内置列为 index；若用户自建了同名列，则取其子字段名
    const indexFieldName = computed(() => {
      if (!props.Field.Options?.Sortable) return null;

      const userCol = (props.Field.Options?.Columns || []).find((c) => c?.Name === 'index');
      if (!userCol) return 'index';              // 内置“#”列

      const list = userCol.List || [];
      if (list.length > 1) return null;           // 多子字段（嵌套路径）不参与排序
      return list[0]?.Name || null;
    });

    const sortRowsByIndex = (rows) => {
      const field = indexFieldName.value;
      if (!field || !rows || rows.length < 2) return rows;

      // 顺序号取行数据里的对应字段；空值排在最后。
      // 用 toRaw 读取，避免 watchEffect 把该字段变成依赖（编辑时不因取值变化而重排）
      const seqOf = (r) => {
        const n = Number(toRaw(r)?.[field]);
        return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
      };

      // 稳定排序：顺序号相同的保持原有先后
      return rows
        .map((r, i) => ({ r, i }))
        .sort((a, b) => (seqOf(a.r) - seqOf(b.r)) || (a.i - b.i))
        .map((x) => x.r);
    };

    // 本组件自己写回 values 的数组：用于区分“外部加载的数据”与“自身的回写”。
    // 外部加载（首次进入 / 切换记录 / 刷新）时按顺序号重排；
    // 自身回写（用户编辑）时不再重排 —— 改完不变，刷新才变。
    let selfWrittenData = null;

    watchEffect(() => {
      const src = fieldData.value;
      const rows = getSizedData(src);

      // toRaw 比较：fieldData.value / tableData.value 都是响应式代理，需还原后比较
      const isSelfWrite = !!src && !!selfWrittenData && toRaw(src) === toRaw(selfWrittenData);

      tableData.value = isSelfWrite ? rows : sortRowsByIndex(rows);
    });

    // 行内置序号（auto__index）：
    //  - 1 起始、自增；删除行后允许断号；
    //  - 一旦有值就不再被框架覆盖 —— 用户可编辑，也可把列绑定到 auto__index 复用为业务序号。
    let autoIndexHighWater = 0;

    watchEffect(() => {
      const rows = tableData.value || [];
      if (!rows.length) return;

      let max = 0;
      rows.forEach((td) => {
        const n = Number(td?.auto__index);
        if (Number.isFinite(n) && n > max) max = n;
      });
      if (max > autoIndexHighWater) autoIndexHighWater = max;

      rows.forEach((td) => {
        if (!td) return;
        if (td.auto__index !== void 0 && td.auto__index !== null && td.auto__index !== '') return;

        autoIndexHighWater += 1;
        td.auto__index = autoIndexHighWater;
      });
    });

    const before = (props.Field.Label !== void 0) ? h(freeFieldLabel, {
      Field: props.Field,
    }) : undefined;

    const showAddBtn = computed(() => {
      if (props.Field.Options?.MaxRows
        && (props.tableData || []).length >= props.Field.Options?.MaxRows) {
        return false;
      }

      if (props.Field.Options?.HideAdd) return false;

      return true;
    });

    const showCell = (p, row = reactiveRowByTableRow.get(p.row) || p.row) => {
      const colNum = Number(p.col.name);

      if (isNaN(colNum)) return true;

      if (row.rowSize !== void 0) {
        return colNum < row.rowSize && !!row[colNum];
      }
      return !!row[colNum];
    };;

    const columns = computed(() => {
      if (!props.Field.Options?.Columns) {
        return [];
      }

      let cls = [];
      for (let i = 0; i < props.Field.Options?.Columns?.length; i += 1) {
        const c = props.Field.Options.Columns[i];

        const newC = { ...c };
        newC.name = c.Name;
        newC.label = c.Label;
        newC.field = c.Name;
        newC.required = c.required;
        newC.align = c.align || 'center';
        newC.sortable = c.sortable;
        newC.sort = typeof c.sort === 'function'
          ? function (a, b, rowA, rowB) {
            return c.sort.call(
              this,
              a,
              b,
              reactiveRowByTableRow.get(rowA) || rowA,
              reactiveRowByTableRow.get(rowB) || rowB,
            );
          }
          : c.sort;
        newC.format = c.format;
        newC.style = c.style;
        newC.classes = c.classes;
        newC.headerStyle = c.headerStyle;
        newC.headerClasses = c.headerClasses;

        delete newC.Name;
        delete newC.Label;

        newC.ReadOnly = props.readonly || c.ReadOnly;

        // sort list
        if (newC.List && newC.List.length > 1) {
          newC.List = (newC.List || []).sort((a, b) => a.Index - b.Index);
        }

        cls.push(newC);
      }

      if(props.Field.Options?.Sortable && cls.findIndex(cl => cl.name === 'index') < 0) {
        cls = [
          {
            name: 'index',
            label: '#',
            field : 'index',
            required : true,
            align : 'center',
            sortable : true,
            classes : 'index',
            List: [{
              Name: 'index',
              Type: 'Number',
              required : true,
              Placeholder: '请填写',
            }]
        },
        ...cls];
      }

      // 序号列：只读、按当前显示顺序从 1 连续编号。
      // 编号完全由渲染层派生（不写入行数据），因此删除行后会自动重排、无断号。
      // 仅当显式配置 Options.ShowOrdinal === true 时启用。
      if (props.Field.Options?.ShowOrdinal === true
        && cls.findIndex(cl => cl.name === ORDINAL_COL_NAME) < 0) {
        cls = [
          {
            name: ORDINAL_COL_NAME,
            label: props.Field.Options?.OrdinalLabel || '序号',
            field: ORDINAL_COL_NAME,
            align: 'center',
            sortable: false,
            classes: 'index',
            ReadOnly: true,
          },
          ...cls];
      }

      return cls.concat(
        props.Field.ReadOnly
          ? []
          : [
            {
              name: 'listActions',
              align: 'center',
            },
          ],
      );
    });

    const activeSortColumn = computed(() => {
      const sortBy = tablePagination.value.sortBy;
      return sortBy ? columns.value.find((column) => column.name === sortBy) || null : null;
    });

    const columnField = (col, withLabel = false, pCol) => {
      const field = { ...(col.List ? col.List[0] : col) };
      field.Name = field.Name || field.name || field.field;

      if (withLabel) {
        field.Name = `${(pCol && pCol.field) ? `${pCol.field}.` : ''}${field.Name}`;
      } else {
        delete field.label;
        delete field.Label;
      }

      delete field.field;

      field.ReadOnly = props.Field.ReadOnly || field.ReadOnly;
      field.Required = props.Field.Required || field.Required;

      return field;
    };

    const summaryContent = computed(() => {
      if (
        !tableData.value
        || !props.Field.Options?.Summary?.Pattern
      ) {
        return '';
      }
      let summaryText = props.Field.Options?.Summary?.Pattern;

      for (let i = 0; i < props.Field.Options?.Summary?.Fields?.length; i += 1) {
        const sf = props.Field.Options?.Summary?.Fields[i];
        const fdList = tableData.value.filter((fd) => !!fd[sf.Field]);
        let vi = 0;

        switch (sf.Way) {
          case 'count':
            vi = fdList.length;
            break;
          case 'sum':
            if (fdList) {
              fdList.forEach((fdv) => {
                vi += Number(fdv[sf.Field]) || 0;
              });
            }
            break;
          default:
            break;
        }

        // round vi
        vi = vi.toFixed(
          props.Field.Options?.Summary?.Digits || 2,
        );

        summaryText = summaryText.replace(`$\{${i + 1}}`, vi);
      }
      return summaryText;
    })

    const cellChanged = () => {
      // 记录本次写回的数据：watchEffect 据此判断这是“自身回写”而非“外部加载”，
      // 从而不再按顺序号重排 —— 改完不变，刷新（重新加载数据）才变。
      selfWrittenData = tableData.value;
      setFieldData(tableData.value, emit);
    }

    const addRow = (r) => {
      if (props.Field.Options?.EmitEvent) {
        emit('add');
        return;
      }

      tableData.value = tableData.value || [];
      if (props.Field.Options?.MaxRows
        && tableData.value.length >= props.Field.Options?.MaxRows) {
        return;
      }

      tableData.value.push(r || {});
      cellChanged();
    };

    const deleteRow = (p) => {
      if (props.Field.Options?.EmitEvent) {
        emit('delete', p.row);
        return;
      }

      tableData.value = tableData.value || [];
      if (props.Field.Options?.MinRows
        && tableData.value.length <= props.Field.Options?.MinRows) {
        return;
      }

      const removedIndex = tableData.value.findIndex(
        (td) => td.auto__index === p.row.auto__index,
      );
      if (removedIndex >= 0) {
        tableData.value.splice(removedIndex, 1);
        cellChanged();
      }
    };

    const fieldInstances = new Map();

    const validate = () => {
      if (props.Field.Required && !tableData.value?.length) return false;
      return [...fieldInstances.values()].every((field) => (
        !field || typeof field.validate !== 'function' || field.validate()
      ));
    };

    expose({
      selected,
      addRow,
      deleteRow,
      validate,
    })

    const top = () => [slots.warning && slots.warning(), slots.top && slots.top()];
    const headerCellListActions = (slotProps) => h(QTh, {
      props: slotProps,
      style: 'width: 48px',
    },
    {
      default: () => slots['header-actions'] ? slots['header-actions'](slotProps) :
      (showAddBtn.value && h(QIcon,
        {
          name: 'add',
          class:  'cursor-pointer',
          clickable: true,
          onClick: () => {
            addRow();
          },
        }
      ))
    }
    );

    // QTable clones its columns when rows change. Keep the original editor
    // configuration on the clone, without exposing it as a field option.
    const editorColumn = Symbol('editorColumn');
    const tableColumns = computed(() => columns.value.map((column) => ({
      ...column, [editorColumn]: column,
    })));
    const CellEditors = defineComponent({
      name: 'DynamicListCellEditors',
      props: ['row', 'column'],
      setup(cell) {
        return () => {
          const column = cell.column;
          const multiple = column.List?.length > 1;
          const fields = (multiple ? column.List : [column]).map((col) => {
            const key = `${cell.row.auto__index}:${column.name}` +
              (multiple ? `:${col.Name || col.name}` : '');
            return h(FreeField, {
              Field: columnField(col, multiple, column),
              values: cell.row,
              ...(multiple ? { style: 'margin: 4px auto' } : { borderless: true }),
              ref: (instance) => {
                if (instance) fieldInstances.set(key, instance);
                else fieldInstances.delete(key);
              },
              onInput: cellChanged,
            });
          });
          return h('span', { class: 'full-height full-width' }, fields);
        };
      },
    });

    // 序号列的兜底下标：QTable 作用域未提供 rowIndex 时，按数据顺序取。
    const ordinalFallbackIndex = (row) => {
      const idx = (tableRows.value || []).indexOf(row);
      return idx >= 0 ? idx : 0;
    };

    const bodyCell = (slotProps) => {
      // 序号列：只读，直接输出当前显示顺序的行号（从 1 开始）。
      // 不经过 FreeField，因此不写入行数据、不参与校验。
      if (slotProps.col.name === ORDINAL_COL_NAME) {
        const idx = Number.isFinite(Number(slotProps.rowIndex))
          ? Number(slotProps.rowIndex)
          : ordinalFallbackIndex(slotProps.row);
        const rowNumber = idx + 1;

        return h(QTd, {
          props: slotProps,
          class: 'items-center justify-center',
          style: 'padding:0;margin:0;height:auto;width:auto',
        }, () => h('span', { class: 'ordinal-cell' }, String(rowNumber)));
      }

      if (slotProps.col.name === "listActions") {
        const actionSlotProps = {
          ...slotProps,
          row: reactiveRowByTableRow.get(slotProps.row) || slotProps.row,
        };
        return h(QTd, null, {
          default: () =>
            slots["body-actions"]
              ? slots["body-actions"](actionSlotProps)
              : !props.Field.Options?.HideRemove &&
                h(QIcon, {
                  name: "delete",
                  class: "cursor-pointer full-width text-center",
                  clickable: true,
                  onClick: () => deleteRow(actionSlotProps),
                }),
        });
      }

      const rowValues = reactiveRowByTableRow.get(slotProps.row) || slotProps.row;
      if (!showCell(slotProps, rowValues)) return;

      return h(
        QTd,
        {
          props: slotProps,
          colspan: slotProps.value ? slotProps.value.colspan || "1" : "1",
          rowspan: slotProps.value ? slotProps.value.rowspan || "1" : "1",
          class: "items-center justify-center",
          style: "padding:0;margin:0;height:auto;width:auto",
        },
        () => h(CellEditors, { row: rowValues, column: slotProps.col[editorColumn] })
      );
    };

    const bottom = () => h(QTr, {
      class: 'summary-tr',
    },[h(QTd, {
      colspan: '100%',
      class: 'text-right summary-td'
    }, [summaryContent.value])]);

    const tableSlots = computed(() => ({
      top: (props.Field.Warning || props.Field.showTop) && top,
      'header-cell-listActions': headerCellListActions,
      'body-cell': bodyCell,
      bottom,
    }));

    const tableRenderer = defineComponent({
      name: 'InputFieldDynamicListTable',
      setup() {
        return () => h(QTable,
          {
            flat: true,
            bordered: true,
            class: "q-ma-xs col",
            style: props.Field.Info?.Style,
            'hide-bottom': !summaryContent.value,
            separator: 'cell',
            pagination: tablePagination.value,
            'onUpdate:pagination': (pagination) => {
              tablePagination.value = pagination;
            },
            ripple: false,
            rules: props.Field.Rules,
            'row-key': "auto__index",
            rows: tableRows.value,
            columns: tableColumns.value,
            selection: props.selection,
            selected: selected.value,
            'onUpdate:selected': (v) => {
              const rows = v.map((row) => reactiveRowByTableRow.get(row) || row);
              selected.value = rows;
              emit('input', rows);
            },
          },
          tableSlots.value,
        );
      },
    });

    const tableNode = () => h(tableRenderer);


    return () => h('div', {
      class: 'free-field-dynamic-list row',
    }, [
      before,
      tableNode(),
    ]);
  },
});
