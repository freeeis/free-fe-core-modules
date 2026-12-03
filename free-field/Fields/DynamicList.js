import { ref, shallowRef, defineComponent, h, computed, watchEffect, toRaw } from 'vue';
import { QTable, QTh, QTd, QTr, QIcon } from 'quasar';
import { useFreeField, freeFieldProps } from '../composible/useFreeField';
import freeFieldLabel from '../composible/freeFieldLabel';
import FreeField from '../composible/fieldWrapper';

// 序号列（只读、渲染层派生、不写入行数据）的列名
const ORDINAL_COL_NAME = '__ordinal__';

// 拖拽手柄列（只读、渲染层派生）的列名
const DRAG_HANDLE_COL_NAME = '__drag_handle__';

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
        Label: '可拖拽排序（行首显示拖拽手柄）',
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
        Label: '显示序号列（从1自动编号）',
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

    // —— 拖拽排序状态 ——
    // draggingRow：正在被拖动的行（用行对象本身标识，跨渲染稳定）
    // overRow / overPos：当前悬停的目标行，以及落点在其上方还是下方
    const dragState = shallowRef({
      draggingRow: null,
      overRow: null,
      overPos: null,
    });

    const resetDragState = () => {
      dragState.value = { draggingRow: null, overRow: null, overPos: null };
    };

    // 行可能是响应式代理，用 toRaw 比较才能稳定命中同一行
    const isSameRow = (a, b) => !!a && !!b && toRaw(a) === toRaw(b);

    const onDragStart = (e, row) => {
      if (!row) return;

      dragState.value = { draggingRow: row, overRow: null, overPos: null };

      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        try {
          e.dataTransfer.setData('text/plain', 'free-field-dynamic-list-row');
        } catch (err) {
          // 部分浏览器要求在 dragstart 中设置数据，失败时忽略
        }
      }
    };

    const onDragEnd = () => {
      resetDragState();
    };

    // 悬停到某一行：按鼠标在目标行内的上下半区，决定落在该行之前还是之后
    const onDragOver = (e, row) => {
      const st = dragState.value;
      if (!st.draggingRow || !row) return;

      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';

      let pos = 'after';
      const tr = e.currentTarget?.closest?.('tr');
      if (tr) {
        const rect = tr.getBoundingClientRect();
        pos = (e.clientY - rect.top) < (rect.height / 2) ? 'before' : 'after';
      }

      if (!isSameRow(st.overRow, row) || st.overPos !== pos) {
        dragState.value = { draggingRow: st.draggingRow, overRow: row, overPos: pos };
      }
    };

    const onDragLeave = (e, row) => {
      const st = dragState.value;
      if (!isSameRow(st.overRow, row)) return;

      // 只是在同一行内移动（单元格之间）时不清除提示
      const tr = e.currentTarget?.closest?.('tr');
      const nextTr = e.relatedTarget?.closest?.('tr');
      if (tr && nextTr && tr === nextTr) return;

      dragState.value = { draggingRow: st.draggingRow, overRow: null, overPos: null };
    };

    const onDrop = (e, row) => {
      const st = dragState.value;
      const fromRow = st.draggingRow;
      const toRow = st.overRow || row;
      const pos = st.overPos || 'before';

      e.preventDefault();
      resetDragState();

      if (!fromRow || !toRow || isSameRow(fromRow, toRow)) return;

      // 真正改变数据顺序：把被拖动的行移动到目标行的前/后
      const arr = tableData.value || [];
      const idxOf = (r) => arr.findIndex((x) => isSameRow(x, r));

      const fromIdx = idxOf(fromRow);
      if (fromIdx < 0) return;

      // 先取出被移动的行（保持同一个对象引用），再从原位置摘除
      const moved = arr[fromIdx];
      arr.splice(fromIdx, 1);

      let insertIdx = idxOf(toRow);
      if (insertIdx < 0) {
        insertIdx = arr.length;
      } else if (pos === 'after') {
        insertIdx += 1;
      }

      arr.splice(insertIdx, 0, moved);
      cellChanged();
    };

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

    // 行顺序说明：
    //  - 行的先后完全由“数据数组本身的顺序”决定（拖拽排序会真正改变数组顺序）。
    //  - 不再依赖任何 “index/序号字段” 来决定顺序：历史数据里遗留的 index 字段
    //    仅作为普通业务字段保留，不会影响行的排列。
    //  - “序号列”(Options.ShowOrdinal) 是另一件事：它只按当前显示顺序从 1 开始编号，
    //    与排序无关，拖拽后编号会跟随新的显示顺序连续编号。

    watchEffect(() => {
      tableData.value = getSizedData(fieldData.value);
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

      // 序号列：只读、按当前显示顺序从 1 连续编号。
      // 与排序完全无关：序号是渲染层派生的连续编号（不写入行数据），
      // 拖拽排序也不会影响它的编号规则；删除行后自动重排、无断号。
      // 仅在显式配置 Options.ShowOrdinal === true 时启用 —— 是否显示序号列
      // 与是否启用拖拽排序互不影响，由使用者自行决定。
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

      // 拖拽手柄列：Options.Sortable 打开时，在每行最前面显示一个可拖拽的小图标。
      // 拖拽会真正改变数据的先后顺序（写回数组顺序），与序号列无关。
      if (props.Field.Options?.Sortable
        && !props.Field.ReadOnly
        && !props.readonly
        && cls.findIndex(cl => cl.name === DRAG_HANDLE_COL_NAME) < 0) {
        cls = [
          {
            name: DRAG_HANDLE_COL_NAME,
            label: '',
            field: DRAG_HANDLE_COL_NAME,
            align: 'center',
            sortable: false,
            classes: 'drag-handle-col',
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

    // 序号列的兜底下界：QTable 作用域未提供 rowIndex 时，按数据顺序取。
    const ordinalFallbackIndex = (row) => {
      const idx = (tableRows.value || []).indexOf(row);
      return idx >= 0 ? idx : 0;
    };

    // 拖拽事件（绑定在每个单元格上）：
    // HTML5 Drag & Drop 的 dragover/drop 会冒泡到单元格，
    // 通过 currentTarget.closest('tr') 找到所在行，再按鼠标在行内的上下半区
    // 决定落点是在该行之前还是之后。
    const dragCellProps = (rowValues) => ({
      onDragover: (e) => onDragOver(e, rowValues),
      onDragleave: (e) => onDragLeave(e, rowValues),
      onDrop: (e) => onDrop(e, rowValues),
    });

    // 拖拽视觉反馈：
    //  - 被拖动的行：半透明
    //  - 落点行：在上/下方画一条主色线（同一行的所有单元格都画，视觉上连成一条）
    const dragRowClass = (rowValues) => {
      const st = dragState.value;
      const cls = [];

      if (isSameRow(st.draggingRow, rowValues)) cls.push('dynamic-list-row-dragging');
      if (isSameRow(st.overRow, rowValues)) {
        cls.push('dynamic-list-row-drop-target');
        cls.push(`dynamic-list-row-drop-${st.overPos}`);
      }

      return cls.length ? cls.join(' ') : null;
    };

    const bodyCell = (slotProps) => {
      const rowValues = reactiveRowByTableRow.get(slotProps.row) || slotProps.row;

      const rowCls = dragRowClass(rowValues);
      const cellClass = `items-center justify-center${rowCls ? ` ${rowCls}` : ''}`;
      const cellStyle = 'padding:0;margin:0;height:auto;width:auto';

      // 拖拽手柄列：整列不可编辑，单元格内是一个可拖拽的小图标。
      if (slotProps.col.name === DRAG_HANDLE_COL_NAME) {
        // QTable 自身按列排序时，显示顺序与数据顺序不一致，拖拽会产生歧义 —— 暂时禁用。
        const sorting = !!tablePagination.value.sortBy;

        return h(QTd, {
          props: slotProps,
          class: cellClass,
          style: `${cellStyle};width:32px`,
          ...dragCellProps(rowValues),
        }, () => h('span', {
          class: `dynamic-list-drag-handle${sorting ? ' dynamic-list-drag-handle-disabled' : ''}`,
          draggable: !sorting,
          title: sorting ? '排序状态下不支持拖拽调整顺序' : '拖动以调整顺序',
          style: 'width:24px;height:24px;min-width:24px;display:inline-flex;align-items:center;justify-content:center;',
          onDragstart: (e) => onDragStart(e, rowValues),
          onDragend: onDragEnd,
        }, h('span', {
          'aria-hidden': 'true',
          style: 'display:grid;grid-template-columns:repeat(2,2.5px);gap:2px;',
        }, Array.from({ length: 6 }, (_, index) => h('span', {
          key: index,
          style: 'width:2.5px;height:2.5px;border-radius:50%;background:#888;',
        })))));
      }

      // 序号列：只读、直接输出当前显示顺序的行号（从 1 开始）。
      // 与排序无关：不经过 FreeField，因此不写入行数据、不参与校验。
      if (slotProps.col.name === ORDINAL_COL_NAME) {
        const idx = Number.isFinite(Number(slotProps.rowIndex))
          ? Number(slotProps.rowIndex)
          : ordinalFallbackIndex(slotProps.row);
        const rowNumber = idx + 1;

        return h(QTd, {
          props: slotProps,
          class: cellClass,
          style: cellStyle,
          ...dragCellProps(rowValues),
        }, () => h('span', { class: 'ordinal-cell' }, String(rowNumber)));
      }

      if (slotProps.col.name === "listActions") {
        const actionSlotProps = {
          ...slotProps,
          row: rowValues,
        };
        return h(QTd, {
          class: rowCls || undefined,
          style: cellStyle,
          ...dragCellProps(rowValues),
        }, {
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

      if (!showCell(slotProps, rowValues)) return;

      return h(
        QTd,
        {
          props: slotProps,
          colspan: slotProps.value ? slotProps.value.colspan || "1" : "1",
          rowspan: slotProps.value ? slotProps.value.rowspan || "1" : "1",
          class: cellClass,
          style: cellStyle,
          ...dragCellProps(rowValues),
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
            'table-row-class-fn': (row) => dragRowClass(
              reactiveRowByTableRow.get(row) || row,
            ),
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
