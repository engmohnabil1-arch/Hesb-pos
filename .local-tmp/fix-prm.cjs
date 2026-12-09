const fs = require('fs');
const f = 'src/components/pos/PartialRefundModal.tsx';
let s = fs.readFileSync(f, 'utf8');
const block = [
'// Partial Refund & Instant Exchange State',
'const [refundQuantities, setRefundQuantities] = useState<Record<number, number>>({});',
"const [refundCondition, setRefundCondition] = useState<'restock' | 'waste'>('restock');",
"const [refundSuccessMsg, setRefundSuccessMsg] = useState<string>('');",
"const [refundErrorMsg, setRefundErrorMsg] = useState<string>('');",
"const [refundOrderSearch, setRefundOrderSearch] = useState<string>('');",
"const [refundPaymentFilter, setRefundPaymentFilter] = useState<string>('all');",
"const [selectedRefundOrderId, setSelectedRefundOrderId] = useState<string>('');",
"const [exchangeProductId, setExchangeProductId] = useState<string>('');",
"const [exchangeQty, setExchangeQty] = useState<number>(1);",
"const [refundReason, setRefundReason] = useState<string>('');",
"const [refundTenderChoice, setRefundTenderChoice] = useState<'original_tender' | 'cash_drawer'>(",
"  'original_tender'",
');',
''
].join('\n');
const inFn = [
'  // Partial Refund & Instant Exchange State',
'  const [refundQuantities, setRefundQuantities] = useState<Record<number, number>>({});',
"  const [refundCondition, setRefundCondition] = useState<'restock' | 'waste'>('restock');",
"  const [refundSuccessMsg, setRefundSuccessMsg] = useState<string>('');",
"  const [refundErrorMsg, setRefundErrorMsg] = useState<string>('');",
"  const [refundOrderSearch, setRefundOrderSearch] = useState<string>('');",
"  const [refundPaymentFilter, setRefundPaymentFilter] = useState<string>('all');",
"  const [selectedRefundOrderId, setSelectedRefundOrderId] = useState<string>('');",
"  const [exchangeProductId, setExchangeProductId] = useState<string>('');",
"  const [exchangeQty, setExchangeQty] = useState<number>(1);",
"  const [refundReason, setRefundReason] = useState<string>('');",
"  const [refundTenderChoice, setRefundTenderChoice] = useState<'original_tender' | 'cash_drawer'>(",
"    'original_tender'",
'  );',
''
].join('\n');
if (!s.includes(block.slice(0, 60))) { console.log('BLOCK NOT FOUND'); process.exit(1); }
s = s.replace(block, '');
const anchor = 'export function PartialRefundModal(props: PartialRefundModalProps) {\n';
const destructEnd = "  const setActiveComboBadge = props.onActiveComboBadge;\n";
if (!s.includes(destructEnd)) { console.log('ANCHOR NOT FOUND'); process.exit(1); }
s = s.replace(destructEnd, destructEnd + '\n' + inFn);
fs.writeFileSync(f, s);
console.log('moved hooks into component');
console.log(s.split('\n').slice(58, 95).join('\n'));
