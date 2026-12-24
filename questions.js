/* Question bank.
   mc(topic, level, question, [correct, wrong, wrong, wrong], why, hint, code)
   num(topic, level, hint, make) : make() returns {q, ans, unit, why, code?} with fresh numbers each time
   flash(topic, level, question, answer) : self-rated
   long(topic, question, scoring points) : written answer, graded later
   level: 1 basic, 2 interview standard, 3 hard */
const TOPICS = {
  circuits: 'Circuits', digital: 'Digital logic', code: 'C and Python',
  devices: 'Devices and fabrication', debug: 'Debugging',
  engineering: 'General engineering', behavioral: 'Behavioral'
};
/* How strongly each company target pulls in each topic. */
const TARGETS = {
  all: { name: 'Everything', w: { circuits: 1, digital: 1, code: 1, devices: 1, debug: 1, engineering: 1, behavioral: 1 } },
  spacex: { name: 'SpaceX', w: { circuits: 3, digital: 2, code: 2, devices: .3, debug: 3, engineering: 1.5, behavioral: 1 } },
  gf: { name: 'GlobalFoundries', w: { circuits: 1, digital: 1.5, code: .7, devices: 4, debug: 2, engineering: 1, behavioral: 1 } },
  cat: { name: 'Caterpillar', w: { circuits: 1.5, digital: 1, code: 1.5, devices: .2, debug: 2, engineering: 2, behavioral: 3.5 } }
};
const BANK = [];
{
const add = (type, topic, level, o) => {
  // ids come from the text so that adding questions never shifts saved progress
  let h = 5381; for (const c of o.key) h = (h * 33 ^ c.charCodeAt(0)) >>> 0;
  BANK.push({ id: topic + '-' + h.toString(36), type, topic, level, ...o });
};
const mc = (topic, level, q, opts, why, hint, code) => add('mc', topic, level, { key: q + (code || ''), q, opts, why, hint, code });
const num = (topic, level, key, hint, make) => add('num', topic, level, { key, hint, make, exact: topic === 'code' || EXACT.includes(key) });
const flash = (topic, level, q, answer) => add('flash', topic, level, { key: q, q, answer });
const long = (topic, q, points) => add('long', topic, 2, { key: q, q, points });
const EXACT = ['address bits', 'fifo depth']; // whole-number answers that must match exactly, as all code answers do
const pick = a => a[Math.floor(Math.random() * a.length)];
const sig = (x, n = 3) => String(+x.toPrecision(n));

/* ---------- Circuits ---------- */
num('circuits', 1, 'loaded divider', 'Combine the lower resistor and the load in parallel first.', () => {
  const v = pick([3.3, 5, 9, 12]), r = pick([1, 2.2, 4.7, 10]), k = pick([1, 2, 4]), p = r * r * k / (r + r * k);
  return { q: `Two ${r} kΩ resistors divide ${v} V in half. A ${sig(r * k)} kΩ load is connected across the lower one. What is the output voltage?`, ans: v * p / (r + p), unit: 'V',
    why: `The load and lower resistor in parallel make ${sig(p)} kΩ, so the output is ${v} × ${sig(p)} / (${r} + ${sig(p)}).` };
});
num('circuits', 1, 'rc cutoff', 'Cutoff is 1 / (2πRC).', () => {
  const r = pick([1, 2.2, 4.7, 10]), c = pick([1, 10, 100]);
  return { q: `An RC low-pass filter uses ${r} kΩ and ${c} nF. What is its cutoff frequency?`, ans: 1e3 / (2 * Math.PI * r * c), unit: 'kHz',
    why: `f = 1 / (2πRC), with RC = ${sig(r * c)} µs. At that frequency the output is down 3 dB.` };
});
num('circuits', 2, 'rc charge time', 'After a time t the voltage is V(1 − e^(−t/RC)).', () => {
  const r = pick([10, 22, 47, 100]), c = pick([0.1, 1, 10]), f = pick([[50, .5], [90, .9], [63.2, .632]]);
  return { q: `A ${c} µF capacitor charges from 0 V through ${r} kΩ. How long does it take to reach ${f[0]}% of the supply?`, ans: -r * c * Math.log(1 - f[1]), unit: 'ms',
    why: `RC = ${sig(r * c)} ms, and t = −RC × ln(1 − ${f[1]}) = ${sig(-Math.log(1 - f[1]))} RC.` };
});
num('circuits', 1, 'led resistor', 'The resistor drops whatever the LED does not.', () => {
  const v = pick([3.3, 5, 12]), vf = pick([1.8, 2, 2.2]), i = pick([5, 10, 15]);
  return { q: `An LED drops ${vf} V and should run at ${i} mA from ${v} V. What series resistance is needed?`, ans: (v - vf) / i * 1e3, unit: 'Ω',
    why: `R = (${v} − ${vf}) / ${i} mA.` };
});
num('circuits', 1, 'noninverting amp', 'Gain is 1 + Rf/Rg.', () => {
  const g = pick([1, 2, 4.7]), k = pick([2, 4, 9]), v = pick([0.1, 0.2, 0.25]);
  return { q: `An ideal non-inverting amplifier has Rf = ${sig(g * k)} kΩ and Rg = ${g} kΩ. The input is ${v} V. What is the output?`, ans: v * (1 + k), unit: 'V',
    why: `Gain = 1 + Rf/Rg = ${1 + k}. Forgetting the 1 is the common mistake.` };
});
num('circuits', 1, 'inverting amp', 'Gain is −Rf/Rin. Watch the sign.', () => {
  const g = pick([1, 2.2, 10]), k = pick([2, 5, 10]), v = pick([0.1, 0.3, 0.5]);
  return { q: `An ideal inverting amplifier on ±12 V supplies has Rf = ${sig(g * k)} kΩ and Rin = ${g} kΩ. The input is ${v} V. What is the output?`, ans: -v * k, unit: 'V',
    why: `Gain = −Rf/Rin = −${k}. The inverting input sits at a virtual ground.` };
});
num('circuits', 2, 'buck duty', 'In steady state the average inductor voltage is zero.', () => {
  const p = pick([[12, 5], [12, 3.3], [24, 5], [28, 12], [5, 1.8]]);
  return { q: `An ideal buck converter in continuous conduction makes ${p[1]} V from ${p[0]} V. What is the duty cycle?`, ans: p[1] / p[0] * 100, unit: '%',
    why: `D = Vout / Vin. Real converters run slightly higher to cover losses.` };
});
num('circuits', 2, 'ldo heat', 'The regulator drops the voltage difference at the full load current.', () => {
  const p = pick([[5, 3.3], [12, 5], [9, 5]]), i = pick([100, 200, 300, 500]);
  return { q: `A linear regulator makes ${p[1]} V from ${p[0]} V at ${i} mA. How much power does it turn into heat? Ignore quiescent current.`, ans: (p[0] - p[1]) * i / 1e3, unit: 'W',
    why: `P = (${p[0]} − ${p[1]}) × ${i} mA. A follow-up is often whether the package can shed that heat.` };
});
num('circuits', 2, 'cap droop', 'Use I = C × dV/dt.', () => {
  const c = pick([47, 100, 220, 470]), i = pick([10, 20, 50]), t = pick([100, 200, 500]);
  return { q: `A ${c} µF capacitor alone supplies a ${i} mA load for ${t} µs. How far does its voltage fall?`, ans: i * t / c, unit: 'mV',
    why: `ΔV = I × t / C. ESR adds an extra immediate drop of I × ESR.` };
});
num('circuits', 1, 'adc lsb', 'Divide the reference by the number of codes.', () => {
  const b = pick([8, 10, 12]), v = pick([2.5, 3.3, 5]);
  return { q: `A ${b}-bit ADC has a ${v} V reference. How large is one step?`, ans: v / 2 ** b * 1e3, unit: 'mV',
    why: `${v} V / 2^${b} = ${v} V / ${2 ** b}.` };
});
mc('circuits', 1, 'What does a decoupling capacitor next to a chip mainly do?', ['Supplies fast current bursts locally', 'Blocks DC from reaching the chip', 'Raises the average supply voltage', 'Limits the chip’s steady current'], 'Trace and wire inductance stops the main supply from responding quickly. The nearby capacitor covers the fast part of the current.', 'Think about the inductance between the regulator and the chip.');
mc('circuits', 2, 'Why place a flyback diode across a relay coil?', ['To give the coil current a path at turn-off', 'To let the coil energize more quickly', 'To rectify the AC supplied to the coil', 'To reduce the coil’s holding current'], 'Inductor current cannot stop instantly. Without a path, the voltage across the switch spikes until something breaks down.', 'What happens to V = L di/dt when a switch opens?');
mc('circuits', 2, 'I2C rise times are too slow. What is the most direct fix?', ['Use lower-value pull-up resistors', 'Use higher-value pull-up resistors', 'Add capacitance to both bus lines', 'Remove the pull-ups altogether'], 'The rise time is set by pull-up resistance times bus capacitance. The lower limit on resistance is the current that devices can sink.', 'The bus lines are RC circuits when released.');
mc('circuits', 2, 'An op-amp output sits at the positive rail with a small DC input. Which fault fits best?', ['The feedback resistor is open', 'The input signal is grounded', 'The load resistance is too high', 'The supply bypass cap is missing'], 'With no feedback, the open-loop gain amplifies any tiny input difference until the output saturates.', 'What keeps the gain finite?');
mc('circuits', 2, 'What limits how fast a large op-amp output step can change?', ['Slew rate', 'Input offset voltage', 'Input bias current', 'Common-mode rejection'], 'Slew rate is the maximum dV/dt at the output. Gain-bandwidth limits small signals instead.');
mc('circuits', 3, 'Two ceramic capacitors have equal capacitance, but one is in a smaller package. Why might the small one help at high frequency?', ['It has lower parasitic inductance', 'It has a higher voltage rating', 'It stores more charge per volt', 'It has a lower leakage current'], 'Above self-resonance a capacitor looks inductive. A smaller loop has less inductance, so it stays useful to higher frequencies.', 'What does a capacitor look like above self-resonance?');
mc('circuits', 3, 'A long 50 Ω line is driven by a 10 Ω output into a high-impedance input, and it rings. Which change fits best?', ['Add about 40 Ω in series at the driver', 'Add about 40 Ω in series at the receiver', 'Add a 10 Ω shunt resistor at the driver', 'Make the trace longer to add delay'], 'Source termination brings driver plus resistor to 50 Ω, which absorbs the reflection coming back from the open end.', 'Match the source to the line.');
flash('circuits', 1, 'State Kirchhoff’s two laws and what each one conserves.', 'Current law: currents into a node sum to zero, which conserves charge. Voltage law: voltages around a loop sum to zero, which conserves energy.');
flash('circuits', 2, 'When would you choose a linear regulator over a buck converter?', 'When noise, simplicity or cost matters more than efficiency, and the voltage drop times current is small. A buck wins at large drops or high current, but adds ripple, an inductor and layout work.');
flash('circuits', 2, 'What is ground bounce?', 'A local ground shifts because fast or large current flows through the inductance and resistance of its return path. Other circuits sharing that path see the shift as noise.');

/* ---------- Digital logic ---------- */
num('digital', 2, 'max clock', 'The period must cover clock-to-Q, logic and setup.', () => {
  const a = pick([0.2, 0.3, 0.5]), b = pick([2, 3.2, 4]), c = pick([0.1, 0.3, 0.5]), t = a + b + c;
  return { q: `Clock-to-Q is ${a} ns, the longest logic path is ${b} ns and setup time is ${c} ns. Ignoring skew, what is the maximum clock frequency?`, ans: 1e3 / t, unit: 'MHz',
    why: `The minimum period is ${sig(t)} ns. Hold time does not limit the frequency.` };
});
num('digital', 1, 'uart time', 'Count the start and stop bits.', () => {
  const b = pick([9600, 19200, 115200]), n = pick([1, 10, 64]);
  return { q: `How long does a UART take to send ${n} byte${n > 1 ? 's' : ''} at ${b} baud with 8 data bits, no parity and 1 stop bit?`, ans: n * 1e4 / b, unit: 'ms',
    why: `Each byte takes 10 bits: 1 start, 8 data and 1 stop.` };
});
num('digital', 3, 'fifo depth', 'Find how many words leave while the burst is arriving.', () => {
  const p = pick([[100, 50], [80, 60], [200, 150], [100, 80]]), n = pick([40, 80, 120]);
  return { q: `A writer sends a burst of ${n} words at ${p[0]} MHz, one per cycle. The reader drains one word per cycle at ${p[1]} MHz. Ignoring synchronizer delay, what FIFO depth is needed?`, ans: n * (1 - p[1] / p[0]), unit: 'words',
    why: `The reader removes ${n * p[1] / p[0]} words during the burst, and the FIFO holds the rest. Add margin for pointer synchronization in a real design.` };
});
num('digital', 1, 'address bits', 'How many addresses are there?', () => {
  const k = pick([1, 4, 16, 64, 256]);
  return { q: `How many address bits does a byte-addressed ${k} KiB memory need?`, ans: Math.log2(k * 1024), unit: 'bits', why: `${k} KiB is 2^${Math.log2(k * 1024)} bytes.` };
});
mc('digital', 1, 'What separates a latch from a flip-flop?', ['A latch is level-sensitive', 'A latch needs two clocks', 'A flip-flop has no memory', 'A flip-flop is asynchronous'], 'A latch is transparent while enabled. A flip-flop samples only at a clock edge.');
mc('digital', 2, 'A path fails hold time. Which change can fix it?', ['Add delay to the data path', 'Slow down the system clock', 'Speed up the data path logic', 'Raise the setup time margin'], 'Hold compares two events at the same edge, so the clock period does not matter. The data must arrive later.', 'Does the clock period appear in the hold equation?');
mc('digital', 2, 'How do you safely pass a single slow control bit into another clock domain?', ['Through two flip-flops in series', 'Through one large combinational gate', 'Through a latch on the source clock', 'Directly, if both clocks are fast'], 'The second flop gives a metastable first flop time to settle. A multi-bit bus needs a handshake, an async FIFO or Gray code.');
mc('digital', 3, 'Why are async FIFO pointers sent across domains in Gray code?', ['Only one bit changes per increment', 'It needs fewer bits than binary', 'It removes the need to synchronize', 'It makes subtraction much simpler'], 'If a pointer is sampled mid-change, the result is either the old or the new value, never a wild one.', 'What if several bits are sampled while they change?');
mc('digital', 2, 'What does this Verilog infer?', ['A latch on y', 'A flip-flop on y', 'A two-input mux', 'Pure combinational logic'], 'When en is 0, y is never assigned, so it must hold its old value. Add an else branch or a default assignment.', 'What is y when en is 0?', 'always @(*) begin\n  if (en)\n    y = d;\nend');
mc('digital', 3, 'What do a and b do on each clock edge?', ['They swap values', 'Both take a’s old value', 'Both take b’s old value', 'They keep their values'], 'Non-blocking assignments read all right-hand sides first and update together. Blocking assignments would make both equal.', 'When are the right-hand sides read?', 'always @(posedge clk) begin\n  a <= b;\n  b <= a;\nend');
mc('digital', 1, 'What is −5 in 8-bit two’s complement?', ['1111 1011', '1000 0101', '1111 1010', '0111 1011'], '5 is 0000 0101. Invert to get 1111 1010, then add 1.', 'Invert the bits, then add one.');
mc('digital', 2, 'Which bus fits several chips on a board when pin count matters more than speed?', ['I2C', 'SPI', 'PCI Express', 'RS-232'], 'I2C shares two wires and uses addresses. SPI is faster, but usually needs a select line for each device.');
mc('digital', 2, 'How does a Moore machine differ from a Mealy machine?', ['Its outputs depend on state alone', 'Its outputs depend on inputs alone', 'It always needs fewer states', 'It works without a clock signal'], 'Mealy outputs also depend on inputs, so they can react a cycle earlier, but they can pass input glitches through.');
mc('digital', 2, 'A CPU reads old data from a buffer that DMA just filled. What is the likely cause?', ['The cache was not invalidated', 'The buffer was allocated too big', 'The DMA clock is too fast', 'The stack pointer is misaligned'], 'DMA wrote to memory while the CPU read a stale cached copy. Invalidate those lines, or use coherent or uncached memory.', 'Where else can a copy of the data live?');
flash('digital', 2, 'What is metastability, and can it be eliminated?', 'A flip-flop whose input changes near the clock edge can hover between states for an unpredictable time. It can’t be eliminated between unrelated clocks, only made very rare by adding settling time.');
flash('digital', 1, 'Compare SPI, I2C and UART in one breath each.', 'SPI: clocked, full duplex, fast, one select per device. I2C: clocked, two shared wires, addressed, open-drain with pull-ups. UART: no clock wire, both ends agree on baud rate, usually point to point.');
flash('digital', 2, 'What do setup and hold time mean?', 'Setup is how long data must be stable before the clock edge. Hold is how long it must stay stable after the edge.');

/* ---------- C and Python ---------- */
mc('code', 2, 'This ring buffer uses head == tail to mean empty. What goes wrong when all N slots fill?', ['It looks empty', 'It writes past the array', 'It returns the newest item', 'It divides by zero'], 'When full, head wraps around to equal tail. Keep one slot unused, or store a count.', 'Compare head and tail after exactly N pushes.', 'buf[head] = x;\nhead = (head + 1) % N;');
mc('code', 1, 'What does this print?', ['3', '2', '4', '1'], 'p + 2 moves two ints forward, to index 2.', 'Pointer arithmetic counts elements.', 'int a[] = {1, 2, 3, 4};\nint *p = a;\nprintf("%d", *(p + 2));');
mc('code', 2, 'Why mark a flag shared with an interrupt handler as volatile?', ['So every read goes to memory', 'So updates to it are atomic', 'So it is stored in flash', 'So the handler runs faster'], 'Without volatile, the compiler may keep the flag in a register and loop forever. Volatile does not make read-modify-write atomic.', 'What could the compiler assume about a loop that never changes the flag?');
mc('code', 2, 'What is wrong with this function?', ['It returns a dead stack address', 'It leaks memory on every call', 'It writes beyond the buffer', 'It never ends the string'], 'buf stops existing when the function returns. Have the caller pass a buffer, or allocate one.', 'How long does buf live?', 'char *name(void) {\n  char buf[8];\n  strcpy(buf, "sensor");\n  return buf;\n}');
mc('code', 1, 'Which expression sets bit 3 of reg and leaves the rest alone?', ['reg |= (1 << 3)', 'reg &= (1 << 3)', 'reg = (1 << 3)', 'reg ^= ~(1 << 3)'], 'OR with a mask sets bits. To clear the bit, use reg &= ~(1 << 3).');
mc('code', 2, 'What does this count?', ['The set bits in x', 'The total bits in x', 'The trailing zeros in x', 'The leading zeros in x'], 'x & (x − 1) clears the lowest set bit, so the loop runs once for each set bit.', 'Try it with x = 12, which is 1100.', 'int n = 0;\nwhile (x) {\n  x &= x - 1;\n  n++;\n}');
mc('code', 3, 'On a typical 32-bit system with default alignment, what is sizeof(struct s)?', ['12', '6', '8', '10'], 'Three padding bytes follow a so that b is 4-byte aligned, and three follow c so arrays stay aligned. Ordering the int first gives 8.', 'The int needs a 4-byte boundary.', 'struct s {\n  char a;\n  int  b;\n  char c;\n};');
mc('code', 3, 'How does this loop behave?', ['It never ends', 'It runs ten times', 'It runs eleven times', 'It never starts'], 'i is unsigned, so it is always at least 0. Decrementing 0 wraps to a huge value, and a[i] then reads out of bounds.', 'What is 0 − 1 for an unsigned type?', 'for (unsigned i = 10; i >= 0; i--)\n  sum += a[i];');
mc('code', 2, 'What is the average time to look up a key in a hash table?', ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], 'The average is constant time. The worst case is O(n), if every key collides.');
mc('code', 2, 'You need to know whether a linked list has a loop, using constant memory. What works?', ['Two pointers at different speeds', 'A hash set of visited nodes', 'Sorting the nodes by address', 'Recursion with a depth count'], 'If there is a loop, the fast pointer eventually meets the slow one. The hash set also works, but uses O(n) memory.');
mc('code', 2, 'What does the second call print?', ['[1, 2]', '[2]', '[1]', 'An error'], 'The default list is created once, when the function is defined. Use None as the default and create the list inside.', 'When is the default value created?', 'def add(x, items=[]):\n    items.append(x)\n    return items\n\nadd(1)\nprint(add(2))');
mc('code', 1, 'What does this print?', ['[0, 4, 16]', '[0, 1, 4]', '[4, 16]', '[0, 2, 4]'], 'The even values from 0 to 4 are 0, 2 and 4. Each one is squared.', undefined, 'print([n * n for n in range(5)\n       if n % 2 == 0])');
mc('code', 2, 'What is the running time?', ['O(n)', 'O(n²)', 'O(log n)', 'O(n log n)'], 'Each pass moves one pointer inward, so there are at most n steps. This relies on nums being sorted.', 'How often can the two pointers move in total?', 'i, j = 0, len(nums) - 1\nwhile i < j:\n    s = nums[i] + nums[j]\n    if s == target: break\n    if s < target: i += 1\n    else: j -= 1');
mc('code', 3, 'Two tasks each run count++ 1,000 times on a shared int. Why can the result be under 2,000?', ['The increment is not atomic', 'The int overflows midway', 'The scheduler skips a task', 'The compiler reorders the loops'], 'Each increment is a read, an add and a write. If the tasks interleave, one update overwrites the other. Use a mutex or an atomic.');
mc('code', 3, 'A low-priority task holds a lock a high-priority task needs, while a medium task keeps running. What is this?', ['Priority inversion', 'A deadlock', 'Stack overflow', 'A cache miss storm'], 'The medium task indirectly blocks the high one. Priority inheritance temporarily raises the lock holder’s priority.');
mc('code', 1, 'What does this return for "level"?', ['True', 'False', '"level"', '"leve"'], 's[::-1] reverses the string, so this tests for a palindrome.', undefined, 'def f(s):\n    return s == s[::-1]');
mc('code', 2, 'Which bug does this contain?', ['It reads one past the end', 'It skips the first element', 'It never updates max', 'It divides by zero'], 'Valid indexes run from 0 to n − 1, so the condition should be i < n.', 'What is the last valid index?', 'int max = a[0];\nfor (int i = 1; i <= n; i++)\n  if (a[i] > max) max = a[i];');
flash('code', 2, 'What is the difference between the stack and the heap?', 'Stack memory is freed automatically when a function returns, and is fast but limited. Heap memory lives until it is freed, and can fragment or leak. Many embedded systems avoid the heap after startup.');
flash('code', 2, 'What should an interrupt handler do, and avoid?', 'Clear the source, grab time-critical data, set a flag or queue a message, then leave. Avoid blocking, long loops, printf and memory allocation.');
flash('code', 2, 'How do you check whether a number is a power of two?', 'x > 0 and (x & (x − 1)) == 0. A power of two has exactly one set bit, and this expression clears it.');

/* ---------- Devices and fabrication ---------- */
num('devices', 2, 'poisson yield', 'Use the Poisson model: Y = e^(−A × D).', () => {
  const a = pick([0.5, 1, 1.5, 2]), d = pick([0.1, 0.2, 0.3, 0.5]);
  return { q: `A die is ${a} cm² and the defect density is ${d} per cm². What yield does the Poisson model predict?`, ans: 100 * Math.exp(-a * d), unit: '%',
    why: `Y = e^(−${sig(a * d)}). Larger dies lose more yield at the same defect density.` };
});
num('devices', 2, 'cpk', 'Use the nearer specification limit.', () => {
  const s = pick([1, 2]), m = pick([100, 102, 97]);
  return { q: `A film has a mean of ${m} nm and a standard deviation of ${s} nm. The limits are 90 and 110 nm. What is Cpk?`, ans: Math.min(110 - m, m - 90) / (3 * s), unit: '', why: `Cpk = distance from the mean to the nearer limit, divided by 3σ. That distance is ${Math.min(110 - m, m - 90)} nm.` };
});
num('devices', 1, 'etch time', 'Divide thickness by rate, then add the over-etch.', () => {
  const t = pick([200, 300, 500]), r = pick([50, 100, 200]), o = pick([10, 20]);
  return { q: `A ${t} nm film etches at ${r} nm per minute. How long should the etch run, including ${o}% over-etch?`, ans: t / r * (1 + o / 100), unit: 'min', why: `${sig(t / r)} minutes clears the film on paper. The extra ${o}% covers variation in thickness and etch rate.` };
});
mc('devices', 1, 'What is the core difference between PVD and CVD?', ['CVD forms the film by a reaction', 'PVD forms the film by a reaction', 'CVD can only deposit metals', 'PVD needs a liquid precursor'], 'PVD moves material physically, as in sputtering. CVD reacts gases at the surface and usually covers steps better.');
mc('devices', 1, 'What turns on an NMOS transistor?', ['Gate-to-source voltage above threshold', 'Gate-to-source voltage below zero', 'Drain-to-source voltage at zero', 'Steady current into the gate'], 'The gate voltage attracts electrons to form a channel between source and drain. The gate itself draws almost no DC current.');
mc('devices', 2, 'What happens to MOSFET threshold voltage as temperature rises?', ['It falls', 'It rises', 'It stays constant', 'It changes sign'], 'Threshold falls and mobility falls too. Leakage therefore rises sharply when hot.');
mc('devices', 2, 'What mainly sets dynamic power in a CMOS chip?', ['Capacitance, voltage squared and frequency', 'Threshold voltage and channel doping', 'Leakage current and temperature', 'Metal resistance and die thickness'], 'P = αCV²f. Lowering voltage helps most because it is squared.');
mc('devices', 2, 'Why is dry etching preferred for small features?', ['It etches mostly downward', 'It needs no mask layer', 'It causes no surface damage', 'It is slower to set up'], 'Directional ions give vertical sidewalls. Wet etching usually removes material equally in all directions and undercuts the mask.');
mc('devices', 2, 'Why did high-k gate dielectrics replace silicon dioxide?', ['They cut leakage at equal capacitance', 'They conduct heat much better', 'They remove the need for doping', 'They lower the metal resistance'], 'Very thin oxide leaks by tunneling. A high-k film can be physically thicker with the same gate capacitance.');
mc('devices', 1, 'What does photolithography do?', ['Transfers a pattern into photoresist', 'Implants dopants into the silicon', 'Grows an oxide over the wafer', 'Polishes the wafer until it is flat'], 'Light through a mask changes the resist, and developing leaves the pattern for etching or implanting.');
mc('devices', 1, 'What is chemical mechanical polishing used for?', ['Making the surface flat between layers', 'Adding dopants to selected regions', 'Growing the gate oxide layer', 'Cutting the wafer into dies'], 'Lithography has a shallow depth of focus, so each new layer needs a flat surface. CMP also removes extra copper.');
mc('devices', 2, 'A control chart shows eight points in a row above the mean, all within limits. What does that suggest?', ['A shift in the process', 'Normal random variation', 'A broken measurement tool', 'Limits that are too tight'], 'Eight in a row on one side is unlikely by chance. It is one of the standard run rules, so investigate before parts fail.', 'How likely is that if each side has a 50% chance?');
mc('devices', 3, 'A process has Cp of 2.0 but Cpk of 0.8. What is wrong?', ['It is off center', 'It varies too much', 'Its limits are invalid', 'Its sample is too small'], 'Cp compares spread with the limits and ignores the mean. A much lower Cpk means the mean sits near one limit.', 'Which of the two ignores the mean?');
mc('devices', 3, 'What is latch-up in CMOS?', ['A parasitic path shorting the supplies', 'A flip-flop stuck between states', 'A gate oxide worn out by age', 'A metal line thinned by current'], 'Parasitic PNP and NPN transistors form a thyristor that stays on. Guard rings and well taps help prevent it.');
flash('devices', 1, 'Explain a PN junction diode in forward and reverse bias.', 'Forward bias lowers the barrier at the junction and current rises exponentially. Reverse bias widens the depletion region, leaving only leakage until breakdown.');
flash('devices', 2, 'Compare a BJT and a MOSFET as a switch.', 'A BJT is controlled by base current and has a saturation voltage. A MOSFET is controlled by gate voltage, draws almost no DC gate current, and acts like a small resistance when on. Its gate charge still costs energy at each switch.');
flash('devices', 2, 'Name the main steps in patterning one layer.', 'Deposit the film, coat with resist, expose through a mask, develop, etch, strip the resist, then clean and inspect.');
flash('devices', 2, 'What is the difference between control limits and specification limits?', 'Control limits come from the process’s own variation and show whether it is stable. Specification limits come from what the product needs. A stable process can still fail spec.');

/* ---------- Debugging ---------- */
mc('debug', 1, 'A board that worked yesterday is dead today. What is the best first check?', ['Measure the supply rails', 'Replace the processor', 'Rewrite the firmware', 'Reflow every connector'], 'Power is quick to check and everything depends on it. Then check clocks, resets and what changed since yesterday.');
mc('debug', 2, 'A bug appears about once an hour. What helps most at first?', ['Finding a way to trigger it sooner', 'Changing several things at once', 'Waiting to see if it goes away', 'Replacing parts one at a time'], 'You cannot confirm a fix that you cannot reproduce. Vary temperature, load, timing and voltage to find what drives it.');
mc('debug', 2, 'A crash disappears when you add a print statement. What does that suggest?', ['A timing or memory bug', 'A bug in the printer code', 'A fault that is now fixed', 'A failing power supply'], 'The print changes timing and stack layout. Suspect a race, an uninitialized variable or a buffer overrun.');
mc('debug', 2, 'A multimeter reads a steady 3.30 V, but the chip keeps browning out. Why?', ['The meter averages out fast dips', 'The meter is loading the supply', 'The chip needs a higher voltage', 'The reset pin has been disabled'], 'A meter updates a few times per second. Trigger a scope on a falling rail to catch a dip lasting microseconds.', 'How fast does a multimeter update?');
mc('debug', 2, 'One unit in ten fails. What is the most informative next step?', ['Swap parts between good and bad units', 'Ship the nine units that work', 'Redesign the whole circuit', 'Raise the test limits slightly'], 'If the fault follows the part, it is that part. If it stays with the board, look there.');
mc('debug', 3, 'A fault appears only when the board is cold. Which cause fits best?', ['A cracked solder joint', 'An infinite software loop', 'A wrong resistor value', 'A missing pull-up resistor'], 'Contraction can open a marginal joint. Local cooling with freeze spray can help narrow it to one part.', 'What changes physically with temperature?');
mc('debug', 2, 'You made two changes and the bug vanished. What should you do next?', ['Undo one change and test again', 'Keep both and close the issue', 'Add a third change for safety', 'Rewrite the test to match'], 'You do not yet know which change mattered, or why. If you cannot turn the bug on and off, you have not proved the cause.');
mc('debug', 2, 'A UART prints garbage, but the garbage is consistent. What do you check first?', ['The baud rate at both ends', 'The length of the cable', 'The size of the stack', 'The supply decoupling'], 'Steady garbage points to a settings mismatch. Measure the width of one bit on a scope to get the true rate.');
flash('debug', 1, 'What is the five whys method, and where does it fail?', 'Ask why repeatedly until you reach a cause you can fix and prevent. It fails when each answer is a guess, or when several causes combine. Back each step with evidence.');
flash('debug', 2, 'Give a general order for debugging an unknown failure.', 'Define the symptom, reproduce it, find what changed, split the system in half, form a hypothesis, test one thing at a time, fix the cause, then prove the bug turns on and off with it.');
flash('debug', 2, 'What separates a root cause from a contributing cause?', 'Removing the root cause prevents the failure. A contributing cause makes it more likely or worse. A good report names both, and why the problem escaped detection.');

/* ---------- Behavioral ---------- */
mc('behavioral', 1, 'In a STAR answer, which part should take the most time?', ['Action', 'Situation', 'Task', 'Result'], 'Interviewers are judging what you did. Keep the setup to a few sentences and finish with a measurable result.');
mc('behavioral', 1, 'Which is the strongest result to end a story with?', ['Test time fell from 40 to 12 minutes', 'Everyone was happy with my work', 'The project went really well overall', 'We finished it and then moved on'], 'A number with a before and after is easy to believe and remember. If you have no number, name what changed.');
mc('behavioral', 2, 'You are asked about a failure. What makes the best answer?', ['A real mistake and what you changed', 'A strength presented as a weakness', 'A failure that a teammate caused', 'A claim that you have had none'], 'Own your part, keep it brief, and spend most of the answer on what you do differently now.');
mc('behavioral', 2, 'You do not know the answer to a technical question. What is the best reply?', ['Say so, then reason aloud', 'Guess with full confidence', 'Change to a topic you know', 'Stay silent until it is over'], 'Interviewers often want to see how you approach the unknown. State what you do know and how you would find out.');
flash('behavioral', 1, 'Give your 30-second introduction out loud.', 'Aim for who you are, one or two relevant projects with a result, and why this role. Check that it stayed under 45 seconds and did not recite your resume.');
flash('behavioral', 1, 'Say aloud why you want to work at your target company.', 'A strong answer names something specific about the work, links it to something you have done, and would not fit a competitor unchanged.');
flash('behavioral', 2, 'Name three questions you would ask the interviewer.', 'Good ones cover what the first six months look like, what the team’s hardest current problem is, and how success is measured. Avoid anything answered on the careers page.');

/* ---------- Written answers, graded later ---------- */
const STAR = ['Sets the situation in one or two sentences', 'States your own responsibility', 'Describes specific actions you took', 'Gives a measurable or concrete result', 'Says what you learned'];
long('debug', 'An I2C sensor works on the bench but drops out whenever a nearby motor runs. Explain how you would find the cause.', ['Confirms the link to motor activity', 'Checks supply, ground and signals with a scope', 'Isolates by separating supplies or distance', 'Tests one hypothesis at a time', 'Proposes a fix and proves it']);
long('debug', 'A device passes every lab test but resets once a day in the field. Walk through your investigation.', ['Gathers logs and the reset cause', 'Compares field and lab conditions', 'Finds a way to reproduce it faster', 'Considers power, firmware and environment', 'Plans a fix and a way to verify it']);
long('devices', 'Yield drops on one tool right after maintenance. How would you confirm the cause and contain the damage?', ['Holds or reroutes affected lots', 'Compares wafer maps by tool and time', 'Reviews what the maintenance changed', 'Uses control charts and a split lot', 'Prevents a repeat with a checklist or monitor']);
long('devices', 'Explain how a MOSFET works to an engineer who has never studied semiconductors.', ['Starts with a voltage-controlled switch', 'Explains the gate, channel and threshold', 'Covers off, linear and saturation behavior', 'Uses plain words or an analogy', 'Mentions a real limit such as leakage']);
long('circuits', 'Design a supply that makes 3.3 V at 1 A from a 12 V battery. Explain your choices.', ['Chooses a buck and says why', 'Compares losses with a linear regulator', 'Discusses the inductor and capacitors', 'Covers protection and battery variation', 'Mentions layout, noise or testing']);
long('code', 'Describe how you would write firmware that samples a sensor every millisecond and logs it to slow flash.', ['Uses a timer for steady sampling', 'Buffers between sampling and writing', 'Keeps the interrupt handler short', 'Handles a full buffer and shared data', 'Considers power loss and flash wear']);
long('digital', 'Explain how you would move a 32-bit value between two unrelated clock domains.', ['Explains metastability and bit skew', 'Rejects synchronizing each bit alone', 'Describes a handshake or async FIFO', 'Explains Gray-coded pointers or stable data', 'Mentions constraints and verification']);
long('code', 'Find the first repeated value in a list of a million integers. Explain your approach, its cost and the edge cases.', ['Clarifies what first repeated means', 'Gives a hash set solution', 'States time and memory cost', 'Offers an option using less memory', 'Covers empty lists and no repeats']);
long('behavioral', 'Tell me about a time you identified a safety problem and what you did.', STAR);
long('behavioral', 'Give an example of a time you contributed to a team’s success.', STAR);
long('behavioral', 'Tell me about a disagreement with a teammate over a technical decision.', STAR);
long('behavioral', 'Tell me about a project that failed or fell behind. What was your part in it?', STAR);
long('behavioral', 'Describe a time you had to learn something quickly to finish a project.', STAR);
long('behavioral', 'Walk me through the project you are proudest of. What would you do differently?', ['Explains the goal and why it mattered', 'Separates your work from the team’s', 'Justifies a key technical decision', 'Gives a concrete result', 'Is honest about what to improve']);
/* ---------- Second batch: more circuits ---------- */
num('circuits', 1, 'ohms law', 'V = I × R.', () => {
  const r = pick([100, 220, 330, 470, 1000]), v = pick([3.3, 5, 9, 12]);
  return { q: `A ${r} Ω resistor has ${v} V across it. How much current flows?`, ans: v / r * 1e3, unit: 'mA', why: `I = V / R = ${v} / ${r}.` };
});
num('circuits', 1, 'resistor power', 'P = V² / R.', () => {
  const r = pick([10, 47, 100, 220]), v = pick([3.3, 5, 12]);
  return { q: `A ${r} Ω resistor has ${v} V across it. How much power does it dissipate?`, ans: v * v / r, unit: 'W', why: `P = V² / R = ${sig(v * v)} / ${r}. Choose a part rated for well above this, often twice.` };
});
num('circuits', 1, 'parallel resistors', 'Product over sum works for two resistors.', () => {
  const [a, b] = pick([[10, 10], [3, 6], [20, 30], [12, 4], [100, 25], [60, 40]]);
  return { q: `What is ${a} kΩ in parallel with ${b} kΩ?`, ans: a * b / (a + b), unit: 'kΩ', why: `${a} × ${b} / (${a} + ${b}). The result is always below the smaller resistor.` };
});
num('circuits', 1, 'capacitors combine', 'Capacitors combine the opposite way to resistors.', () => {
  const [a, b] = pick([[10, 10], [3, 6], [20, 30], [12, 4]]), s = pick([0, 1]);
  return { q: `Two capacitors, ${a} µF and ${b} µF, are in ${s ? 'series' : 'parallel'}. What is the total capacitance?`, ans: s ? a * b / (a + b) : a + b, unit: 'µF', why: s ? `In series, use product over sum: ${a} × ${b} / ${a + b}.` : 'Capacitors in parallel simply add.' };
});
num('circuits', 1, 'battery life', 'Divide capacity by average current.', () => {
  const c = pick([500, 1000, 2000, 3000]), i = pick([10, 25, 50, 100]);
  return { q: `A ${c} mAh battery supplies an average of ${i} mA. What is the ideal run time?`, ans: c / i, unit: 'hours', why: `${c} / ${i}. Real run time is shorter because of temperature, aging and the cutoff voltage.` };
});
num('circuits', 2, 'sleep current', 'Weight each current by the share of time spent in it.', () => {
  const a = pick([20, 50, 100]), s = pick([10, 20, 50]), d = pick([1, 2, 5]);
  return { q: `A sensor node draws ${a} mA for ${d}% of the time and ${s} µA for the rest. What is its average current?`, ans: a * d / 100 + s / 1e3 * (1 - d / 100), unit: 'mA', why: `${a} × ${d / 100} mA awake, plus ${sig(s / 1e3 * (1 - d / 100))} mA asleep.` };
});
num('circuits', 2, 'mosfet loss', 'Conduction loss is I²R.', () => {
  const i = pick([2, 5, 10]), r = pick([5, 10, 20]);
  return { q: `A MOSFET with ${r} mΩ on-resistance carries ${i} A continuously. What is its conduction loss?`, ans: i * i * r / 1e3, unit: 'W', why: `P = I²R = ${i * i} × ${r} mΩ. On-resistance also rises as the part heats up.` };
});
num('circuits', 2, 'junction temperature', 'Temperature rise is power times thermal resistance.', () => {
  const p = pick([0.5, 1, 1.5]), t = pick([30, 40, 50]), a = pick([25, 40, 60]);
  return { q: `A chip dissipates ${p} W with a junction-to-ambient resistance of ${t} °C/W. The air is ${a} °C. How hot is the junction?`, ans: a + p * t, unit: '°C', why: `${a} + ${p} × ${t}. Compare the result with the maximum in the datasheet.` };
});
num('circuits', 3, 'inductor ripple', 'While the switch is on, V = Vin − Vout across the inductor.', () => {
  const [vi, vo] = pick([[12, 3.3], [12, 5], [24, 12]]), l = pick([4.7, 10, 22]), f = pick([250, 500, 1000]);
  return { q: `An ideal buck converter makes ${vo} V from ${vi} V at ${f} kHz with a ${l} µH inductor. What is the peak-to-peak ripple current?`, ans: (vi - vo) * vo / vi / (l * f * 1e-3), unit: 'A', why: `ΔI = (Vin − Vout) × D / (L × f), with D = ${sig(vo / vi)}.` };
});
mc('circuits', 1, 'What does an ideal capacitor look like to steady DC?', ['An open circuit', 'A short circuit', 'A fixed resistor', 'A current source'], 'Once charged, no DC flows. At high frequency its impedance falls toward a short.');
mc('circuits', 1, 'What does an ideal inductor look like to steady DC?', ['A short circuit', 'An open circuit', 'A voltage source', 'A large resistor'], 'With constant current, V = L di/dt is zero. At high frequency its impedance rises.');
mc('circuits', 1, 'How do you connect a multimeter to measure current?', ['In series with the load', 'In parallel with the load', 'Across the supply terminals', 'From the load to ground only'], 'In current mode the meter is nearly a short. Across the supply it would blow its fuse or worse.');
mc('circuits', 1, 'Why add a pull-up resistor to a button input?', ['To define the level when it is open', 'To make the button switch faster', 'To protect the button from heat', 'To raise the supply voltage'], 'With the button open, a floating input can read either level. The pull-up holds it high until the button pulls it low.');
mc('circuits', 2, 'Which arrangement suits an N-channel MOSFET switching a 12 V load from 3.3 V logic?', ['Low side, with a logic-level part', 'High side, gate driven by 3.3 V', 'Low side, with any power MOSFET', 'High side, with the gate at ground'], 'On the low side the source is at ground, so 3.3 V appears fully across gate and source. The part must be specified to turn on at that voltage.', 'What gate-to-source voltage does the transistor see?');
mc('circuits', 3, 'An op-amp follower oscillates when it drives a long cable. What is the usual cause?', ['Cable capacitance cuts phase margin', 'The cable resistance is too high', 'The input bias current is too large', 'The supply voltage is too low'], 'Output resistance and load capacitance add phase lag inside the loop. A small series resistor at the output often fixes it.', 'What does the load add inside the feedback loop?');
flash('circuits', 1, 'Explain voltage, current and resistance to someone new to electronics.', 'Voltage is the push between two points, current is the flow of charge, and resistance is how strongly the path opposes that flow. Ohm’s law links them: V = IR.');
flash('circuits', 2, 'What are the two ideal op-amp rules, and when do they fail?', 'No current flows into the inputs, and negative feedback keeps both inputs at the same voltage. The second rule fails without negative feedback, or when the output saturates or cannot keep up.');

/* ---------- Second batch: short coding steps ---------- */
num('code', 1, 'trace sum', 'Write down total after each pass.', () => {
  const n = pick([4, 5, 6]), k = pick([1, 2, 3]);
  return { q: 'What does this print?', code: `total = 0\nfor i in range(${n}):\n    total += i * ${k}\nprint(total)`, ans: k * n * (n - 1) / 2, unit: '', why: `range(${n}) stops at ${n - 1}. The sum of 0 to ${n - 1} is ${n * (n - 1) / 2}, times ${k}.` };
});
num('code', 1, 'c division', 'Both operands are ints.', () => {
  const a = pick([7, 11, 17, 23]), b = pick([2, 3, 4]);
  return { q: 'What does this print?', code: `int a = ${a}, b = ${b};\nprintf("%d", a / b + a % b);`, ans: Math.floor(a / b) + a % b, unit: '', why: `Integer division gives ${Math.floor(a / b)}, and the remainder is ${a % b}.` };
});
num('code', 1, 'bit ops', 'Convert both numbers to binary first.', () => {
  const a = pick([12, 10, 13, 9]), b = pick([5, 6, 3, 7]), o = pick(['&', '|', '^']), f = { '&': a & b, '|': a | b, '^': a ^ b }[o], s = x => x.toString(2).padStart(4, '0');
  return { q: `In C, what is ${a} ${o} ${b}, as a decimal number?`, ans: f, unit: '', why: `${s(a)} ${o} ${s(b)} = ${s(f)}.` };
});
num('code', 1, 'shift', 'Each left shift doubles the value.', () => {
  const a = pick([1, 3, 5]), n = pick([2, 3, 4]);
  return { q: `In C, what is ${a} << ${n}?`, ans: a << n, unit: '', why: `Shifting left by ${n} multiplies by 2^${n}, so ${a} × ${2 ** n}.` };
});
num('code', 1, 'hex', 'The left digit counts sixteens.', () => {
  const a = pick([0x1F, 0x2A, 0x3C, 0x80, 0xFF, 0x64]);
  return { q: `What is 0x${a.toString(16).toUpperCase()} in decimal?`, ans: a, unit: '', why: `${a >> 4} × 16 + ${a & 15}.` };
});
num('code', 2, 'recursion', 'Expand the calls until n reaches 0.', () => {
  const n = pick([3, 4, 5]), k = pick([2, 3]);
  return { q: `What does f(${n}) return?`, code: `def f(n):\n    if n == 0:\n        return 1\n    return ${k} * f(n - 1)`, ans: k ** n, unit: '', why: `Each call multiplies by ${k}, ${n} times, so the result is ${k}^${n}.` };
});
num('code', 2, 'uint8 wrap', 'A uint8_t holds 0 to 255.', () => {
  const a = pick([200, 220, 250]), b = pick([60, 70, 100]);
  return { q: 'What does this print?', code: `uint8_t x = ${a};\nx += ${b};\nprintf("%d", x);`, ans: (a + b) % 256, unit: '', why: `${a} + ${b} = ${a + b}, which wraps modulo 256.` };
});
num('code', 2, 'binary search steps', 'Each comparison halves what is left.', () => {
  const p = pick([7, 10, 16, 20]);
  return { q: `A sorted list has ${(2 ** p - 1).toLocaleString('en-US')} items. What is the most comparisons a binary search needs, counting one per item it looks at?`, ans: p, unit: '', why: `Each step discards half the list, and 2^${p} − 1 items take at most ${p} steps.` };
});
mc('code', 1, 'What does this print?', ['5', '4', '6', '0'], 'x is 5 when i is copied, and changing x afterwards does not affect i.', 'Does i follow x, or hold a copy?', 'int x = 5;\nint i = x;\nx = 6;\nprintf("%d", i);');
mc('code', 1, 'What does this print?', ['[1, 2, 3, 4]', '[1, 2, 3]', '[4]', 'An error'], 'b and a are two names for the same list. Use a.copy() to get a separate one.', 'How many lists exist here?', 'a = [1, 2, 3]\nb = a\nb.append(4)\nprint(a)');
mc('code', 1, 'What is the last valid index of int a[10]?', ['9', '10', '11', '8'], 'Indexes start at 0. Reading a[10] is out of bounds, and C will not warn you at run time.');
mc('code', 1, 'What does this swap leave in a and b, starting from a = 1 and b = 2?', ['a = 2, b = 2', 'a = 2, b = 1', 'a = 1, b = 2', 'a = 1, b = 1'], 'The first line destroys the old value of a. Save it in a temporary variable first.', 'What does a hold when the second line runs?', 'a = b;\nb = a;');
mc('code', 1, 'What does this test always do?', ['Sets x to 0 and skips the body', 'Compares x with 0 and runs the body', 'Fails to compile in standard C', 'Leaves x alone and runs the body'], 'One = assigns. The assigned value, 0, is false. Use == to compare.', 'Count the equals signs.', 'if (x = 0) {\n  stop();\n}');
mc('code', 1, 'Which Python type is best for counting how often each word appears?', ['A dictionary', 'A tuple', 'A string', 'A boolean'], 'Map each word to its count. collections.Counter does this for you.');
mc('code', 1, 'What does this return for [3, 8, 5]?', ['8', '3', '5', '16'], 'best keeps the largest value seen so far.', undefined, 'def f(a):\n    best = a[0]\n    for x in a:\n        if x > best:\n            best = x\n    return best');
mc('code', 2, 'Which line completes this function that reverses a string in place?', ['s[i] = s[j]; s[j] = t;', 's[j] = s[i]; s[i] = t;', 's[i] = t; s[j] = t;', 's[j] = t; s[i] = s[j];'], 't already holds s[i], so overwrite s[i] first, then put t in s[j].', 'Which value is already safe in t?', 'for (int i = 0, j = strlen(s) - 1;\n     i < j; i++, j--) {\n  char t = s[i];\n  /* ? */\n}');
mc('code', 2, 'What data structure checks for matching brackets most naturally?', ['A stack', 'A queue', 'A hash table', 'A binary tree'], 'Push each opener. Each closer must match the most recent opener, which is on top.');
mc('code', 2, 'You must find two numbers in an unsorted list that add to a target. What is the fastest usual approach?', ['Store seen values in a hash set', 'Compare every pair of values', 'Sort it, then scan each pair', 'Search the list for each value'], 'For each x, check whether target − x was already seen. That takes O(n) time and O(n) memory.', 'For each x, what single value are you looking for?');
mc('code', 2, 'What is wrong with this loop?', ['It uses p after freeing it', 'It frees the same node twice', 'It never reaches the end', 'It skips the first node'], 'Save p->next in a temporary variable before calling free(p).', 'When is p->next read?', 'while (p) {\n  free(p);\n  p = p->next;\n}');
mc('code', 3, 'What is the running time of this function for n of 1 or more?', ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'], 'The inner work is n + n/2 + n/4 and so on, which stays below 2n.', 'Add up the inner loop’s passes: n, n/2, n/4…', 'while n > 0:\n    for i in range(n):\n        work()\n    n //= 2');
mc('code', 3, 'What does this function return for an unsorted list?', ['The longest run without repeats', 'The number of distinct values', 'The most frequent value’s count', 'The length of the whole list'], 'It is a sliding window. start jumps past the previous copy of x, so the window never holds a repeat.', 'What is true of the items between start and i?', 'def f(a):\n    last, start, best = {}, 0, 0\n    for i, x in enumerate(a):\n        if last.get(x, -1) >= start:\n            start = last[x] + 1\n        last[x] = i\n        best = max(best, i - start + 1)\n    return best');
mc('code', 3, 'An ISR updates a 32-bit counter on an 8-bit microcontroller. How should the main loop read it?', ['With interrupts briefly disabled', 'Directly, since it is volatile', 'Through a pointer to the counter', 'Twice, then average the results'], 'The read takes several instructions, so an interrupt can change the value halfway through. Volatile does not prevent that.', 'How many instructions does a 32-bit read take there?');
flash('code', 1, 'What is the difference between passing by value and passing a pointer in C?', 'By value, the function gets a copy and cannot change the original. With a pointer, it gets the address, so it can change the original and avoids copying large data.');
flash('code', 1, 'Say aloud how you would write FizzBuzz.', 'Loop from 1 to n. Test for multiples of 15 first and print FizzBuzz, then 3 for Fizz, then 5 for Buzz, otherwise print the number. Testing 15 last is the classic bug.');
flash('code', 2, 'Say aloud how you would find the second-largest number in one pass.', 'Track the largest and second largest. If x beats the largest, move the old largest down. Otherwise, if x beats the second and differs from the largest, replace the second. Ask how to treat duplicates and lists with fewer than two values.');

/* ---------- Second batch: debugging ---------- */
mc('debug', 1, 'You change one line and the program stops working. What is the fastest first step?', ['Undo the line and confirm it works', 'Rewrite the whole module from scratch', 'Add several more changes to fix it', 'Update every library it depends on'], 'Returning to a known good state proves the change is responsible. Then work out why.');
mc('debug', 1, 'What does "divide and conquer" mean when debugging?', ['Test the middle to rule out half', 'Give each engineer a separate bug', 'Split the code into smaller files', 'Fix the easiest part of it first'], 'Check a signal halfway through the chain. If it is good there, the fault is downstream, and each test halves the search.');
mc('debug', 1, 'An LED does not light. Which single measurement tells you the most?', ['The voltage across the LED', 'The length of its leads', 'The color of its lens', 'The resistance of the battery'], 'Near 0 V means no drive or a short. The full supply voltage means the LED is open or backwards. About 2 V means current should be flowing.');
mc('debug', 1, 'A compiler prints forty errors. Which one do you fix first?', ['The first one listed', 'The last one listed', 'The longest one listed', 'Any one at random'], 'One missing brace or semicolon can cause many later errors. Fix the first and compile again.');
mc('debug', 1, 'Which bug report is most useful?', ['Steps, expected result, actual result', 'A note that it is broken again', 'A guess at which file is at fault', 'A screenshot with no explanation'], 'Someone else must be able to reproduce it. Add the version, the setup and how often it happens.');
mc('debug', 2, 'A bug entered somewhere in the last 200 commits. What finds it fastest?', ['A binary search with git bisect', 'Reading every commit in order', 'Asking who committed most often', 'Reverting all 200 commits at once'], 'Bisect tests the middle commit each time, so 200 commits need about eight tests.');
mc('debug', 2, 'A square wave on your scope shows heavy ringing, but the circuit works. What do you check first?', ['The probe’s ground lead length', 'The oscilloscope’s color settings', 'The processor’s firmware version', 'The room’s ambient temperature'], 'A long ground lead adds inductance and rings by itself. Use a short ground spring and measure again.', 'Could the measurement itself cause this?');
mc('debug', 2, 'An SPI sensor always returns 0xFF. What is the most likely reason?', ['The data line is idle or undriven', 'The sensor has too much gain', 'The sensor is reading correctly', 'The clock is one percent too fast'], 'All ones usually means nobody is driving the line. Check chip select, power, wiring and the clock mode.', 'What does an undriven line with a pull-up read as?');
mc('debug', 2, 'A program slows down over several days, then crashes. What do you suspect first?', ['A memory leak', 'A syntax error', 'A wrong baud rate', 'A missing header file'], 'Plot memory use over time. A steady climb points to a leak or a growing queue or log.');
mc('debug', 2, 'A test fails only when it runs after another test. What does that suggest?', ['State left over between tests', 'A slow computer running them', 'A typing error in the test name', 'An outdated version of the compiler'], 'Something is shared, such as a file, a global or a device setting. Reset it before each test.');
mc('debug', 2, 'A microcontroller hangs. A debugger shows it in the hard fault handler. What do you look at next?', ['The saved program counter', 'The color of the status LED', 'The compiler’s release notes', 'The size of the source file'], 'The stacked program counter and fault registers point to the instruction that failed. Map the address back to source.');
mc('debug', 3, 'A link has bit errors only at full speed on one of ten identical boards. What do you do first?', ['Compare its eye diagram to a good one', 'Lower the speed on all ten boards', 'Rewrite the error correction code', 'Replace its processor straight away'], 'You have a known good reference, so compare signal quality first. That shows whether the fault is margin, noise or timing.', 'You have nine working boards. How can they help?');
mc('debug', 3, 'Adding a 10 pF scope probe to a clock line makes a failing board work. What does that suggest?', ['A marginal timing or edge problem', 'A probe that supplies extra power', 'A clock running at half the speed', 'A fault in the oscilloscope input'], 'The probe slightly slows and delays the edge. Check setup and hold margins, ringing and termination.', 'What does 10 pF do to an edge?');
mc('debug', 3, 'A system deadlocks about once a week. Two tasks each use locks A and B. What do you check first?', ['Whether they lock in the same order', 'Whether the locks have clear names', 'Whether the tasks use much memory', 'Whether the CPU clock is accurate'], 'If one takes A then B and the other takes B then A, each can end up waiting for the other. Use one fixed order.');
flash('debug', 1, 'A website or device "doesn’t work." What do you ask first?', 'What exactly did you expect and see? When did it last work, and what changed? Does it happen every time, and to anyone else?');
flash('debug', 2, 'Your motor will not spin. Talk through your checks.', 'Supply voltage at the driver, enable and fault pins, control signal present, voltage at the motor terminals, then the motor on a bench supply. Each step splits the chain into power, control, driver and motor.');
flash('debug', 2, 'How do you prove a fix works for a bug that appears once a day?', 'First raise the failure rate with stress. Then run long enough that the old version would very likely have failed several times, and put the bug back to confirm the test still catches it.');
long('debug', 'A new board draws ten times its expected current and gets warm. Describe your first hour.', ['Limits current and powers down safely', 'Inspects for shorts and wrong parts', 'Uses heat or voltage drops to locate it', 'Isolates sections of the board', 'Confirms the cause before replacing parts']);
long('debug', 'Users say an app became slow after the latest release. How would you investigate?', ['Defines slow with a measurement', 'Compares the old and new versions', 'Profiles before changing code', 'Considers rollback to protect users', 'Verifies the fix and adds a check']);

/* ---------- General engineering ---------- */
num('engineering', 1, 'unit speed', 'There are 3.6 km/h in 1 m/s.', () => {
  const v = pick([36, 54, 72, 90, 108]);
  return { q: `Convert ${v} km/h to metres per second.`, ans: v / 3.6, unit: 'm/s', why: `${v} × 1000 / 3600.` };
});
num('engineering', 1, 'data transfer', 'There are 8 bits in a byte.', () => {
  const m = pick([100, 250, 500]), r = pick([10, 50, 100]);
  return { q: `How long does it take to send ${m} megabytes over a ${r} megabit per second link, ignoring overhead?`, ans: m * 8 / r, unit: 's', why: `${m} MB is ${m * 8} megabits. Mixing up bits and bytes is the usual slip.` };
});
num('engineering', 1, 'motor power', 'Power is torque times angular speed.', () => {
  const t = pick([2, 5, 10]), n = pick([600, 1200, 3000]);
  return { q: `A motor delivers ${t} N·m at ${n} rpm. What is its mechanical output power?`, ans: t * n * 2 * Math.PI / 60, unit: 'W', why: `Convert ${n} rpm to ${sig(n * 2 * Math.PI / 60)} rad/s, then multiply by ${t}.` };
});
num('engineering', 1, 'gear ratio', 'A reduction trades speed for torque.', () => {
  const r = pick([3, 4, 5, 10]), t = pick([2, 5, 8]);
  return { q: `A motor makes ${t} N·m and drives an ideal ${r}:1 reduction gearbox. What is the output torque?`, ans: r * t, unit: 'N·m', why: `Torque rises by ${r} and speed falls by ${r}, so power stays the same.` };
});
num('engineering', 2, 'series reliability', 'All the parts must work, so multiply.', () => {
  const r = pick([0.9, 0.95, 0.99]), n = pick([2, 3, 5]);
  return { q: `A system needs all ${n} independent parts to work. Each works ${r * 100}% of the time. How reliable is the system?`, ans: 100 * r ** n, unit: '%', why: `${r} to the power ${n}. Adding parts in series always lowers reliability.` };
});
num('engineering', 2, 'redundancy', 'Work out the chance that every unit fails.', () => {
  const r = pick([0.8, 0.9, 0.95]);
  return { q: `Two independent backup pumps each work ${r * 100}% of the time, and either one is enough. How reliable is the pair?`, ans: 100 * (1 - (1 - r) ** 2), unit: '%', why: `Both fail with probability ${sig((1 - r) ** 2)}. A shared cause, such as one power feed, would make the real figure worse.` };
});
num('engineering', 2, 'rss tolerance', 'Independent variations add as squares.', () => {
  const [a, b, c] = pick([[3, 4, 5], [6, 8, 10], [5, 12, 13]]);
  return { q: `Two independent error sources have standard deviations of ${a} and ${b} µm. What is the combined standard deviation?`, ans: c, unit: 'µm', why: `√(${a}² + ${b}²). A worst-case stack would simply add them.` };
});
num('engineering', 3, 'false alarms', 'Picture 10,000 parts and count each group.', () => {
  const p = pick([1, 2]), f = pick([2, 5]), t = p * 0.99, a = (100 - p) * f / 100;
  return { q: `${p}% of parts are bad. A test catches 99% of bad parts and wrongly fails ${f}% of good ones. If a part fails the test, what is the chance it is really bad?`, ans: 100 * t / (t + a), unit: '%', why: `Of 10,000 parts, about ${Math.round(t * 100)} bad and ${Math.round(a * 100)} good ones fail. Good parts are so common that false alarms add up.` };
});
mc('engineering', 1, 'What is the difference between accuracy and precision?', ['Accuracy is closeness to the true value', 'Precision is closeness to the true value', 'Accuracy means having more decimals', 'They are two words for the same thing'], 'Precision is how tightly repeated measurements agree. A tool can be precise and still consistently wrong.');
mc('engineering', 1, 'What is a factor of safety of 3?', ['It fails at three times the design load', 'It has been tested three separate times', 'It includes three identical backup parts', 'It should last for three times as long'], 'It compares strength with expected load, to cover uncertainty in loads, materials and assembly.');
mc('engineering', 1, 'What is the difference between verification and validation?', ['Verification checks against the spec', 'Validation checks against the spec', 'Verification is done by customers', 'Validation is done before design'], 'Verification asks whether you built it right. Validation asks whether you built the right thing for the user.');
mc('engineering', 1, 'What does a version control system mainly give a team?', ['A history of changes they can undo', 'A faster way to compile the code', 'A guarantee that code has no bugs', 'A replacement for testing the code'], 'It records who changed what and why, and lets people work in parallel and return to a good state.');
mc('engineering', 1, 'Which way does heat move through a solid part?', ['Conduction', 'Convection', 'Radiation', 'Evaporation'], 'Convection carries heat away in a moving fluid, and radiation needs no material at all.');
mc('engineering', 2, 'A control loop overshoots and oscillates. Which PID change is a sensible first try?', ['Lower the proportional gain', 'Raise the proportional gain', 'Raise the integral gain', 'Remove the feedback sensor'], 'Too much gain overreacts to error. Extra integral action usually adds overshoot, while derivative action can add damping.');
mc('engineering', 2, 'What does the integral term in a PID controller remove?', ['Steady-state error', 'Sensor noise', 'Startup delay', 'Actuator wear'], 'It builds up while any error remains. If the actuator saturates it can wind up, so the integral is often limited.');
mc('engineering', 2, 'Why must you sample above twice the highest signal frequency?', ['To avoid aliasing', 'To reduce noise power', 'To save storage space', 'To lower the clock rate'], 'Otherwise high frequencies appear as false low ones. Use an analog filter before sampling, because software cannot undo it.');
mc('engineering', 2, 'What does TCP provide that UDP does not?', ['Reliable, ordered delivery', 'Lower delay per packet', 'Delivery to many at once', 'Smaller packet headers'], 'TCP acknowledges and resends data. UDP is lighter and suits live audio or telemetry, where late data is useless.');
mc('engineering', 2, 'What is the main difference between a process and a thread?', ['Threads share memory in a process', 'Processes share memory in a thread', 'A thread cannot run on its own core', 'A process cannot hold two threads'], 'Threads are lighter and share data easily, so they need locks. Processes are isolated from each other’s crashes.');
mc('engineering', 2, 'What does an FMEA do?', ['Ranks ways a design could fail', 'Measures how fast a part wears', 'Lists the cost of every component', 'Schedules the tasks in a project'], 'Failure mode and effects analysis scores severity, likelihood and detection, so the worst risks are dealt with first.');
mc('engineering', 3, 'Two variables rise together in your test data. What should you do before claiming cause?', ['Change one alone and watch the other', 'Collect the same data once more', 'Fit a more complex curve to it', 'Report it, since the trend is clear'], 'A third factor could drive both. A controlled experiment separates cause from coincidence.');
mc('engineering', 3, 'A steel bracket survives its rated load, but cracks after months of vibration. What is the likely cause?', ['Fatigue at a stress concentration', 'A load above its yield strength', 'Thermal expansion of the steel', 'Creep at room temperature'], 'Repeated loads well below yield can grow a crack from a sharp corner or hole. Add a radius, or reduce the vibration.');
flash('engineering', 1, 'How do you make a decision between two designs?', 'List the requirements, separate must-haves from preferences, compare each option on cost, risk, schedule and performance, test the biggest unknown, then record why you chose.');
flash('engineering', 1, 'How would you estimate something you can’t look up?', 'Break it into parts you can guess, state each assumption, multiply through, then check the result against something you know. The reasoning matters more than the exact number.');
flash('engineering', 2, 'What do you do when a requirement is vague?', 'Ask who needs it and why, suggest a measurable version, agree how it will be tested, and write it down. "Fast" might become "responds within 100 ms at full load."');
long('engineering', 'How would you test a product before it ships? Choose something simple, such as an electric kettle.', ['Clarifies users and requirements', 'Covers normal use and edge cases', 'Includes safety and misuse', 'Covers environment and lifetime', 'Prioritizes with limited time']);
long('engineering', 'You must choose between shipping on time and fixing a rare defect. How do you decide?', ['Asks how severe the defect is', 'Estimates how often it will occur', 'Treats safety as non-negotiable', 'Offers options such as a limited release', 'Communicates the risk clearly']);
}

/* ---------- Debug lab ----------
   checks: first = a strong opening move, key = needed to prove the cause, waste = costs time and rules out little */
const LABS = [
{ id: 'motor', topic: 'debug', title: 'The sensor that hates the motor', minutes: 12,
  story: 'A robot reads a position sensor over I2C. On the bench it runs all day. In the robot, reads fail several times a second whenever the drive motor turns. The sensor and motor driver share one ground wire back to the battery.',
  checks: [
    { t: 'Log each read error next to the motor state', r: 'Every error lands while the motor PWM is active. There are none in 20 minutes with it idle.', first: 1, key: 1 },
    { t: 'Scope sensor ground against controller ground', r: 'Spikes of 0.9 V appear at each PWM edge.', key: 1 },
    { t: 'Run the motor from a separate supply', r: 'With no shared return path, there are zero errors at full motor speed.', key: 1 },
    { t: 'Scope the I2C rise times with the motor off', r: 'Edges take 250 ns, within the limit for 400 kHz. The pull-ups look fine.' },
    { t: 'Measure the 3.3 V rail at the regulator', r: '3.29 V with 20 mV of ripple, even with the motor running.' },
    { t: 'Replace the sensor', r: 'The new sensor fails in the same way.', waste: 1 },
    { t: 'Add retries to the I2C driver', r: 'Fewer errors reach the application, but the bus still fails just as often.', waste: 1 }],
  causes: ['Motor current shifts the shared ground', 'The I2C pull-ups are too weak', 'The sensor is defective', 'The driver has a race condition'],
  why: 'Motor current through the shared ground wire moves the sensor’s ground by 0.9 V, so the controller misreads logic levels. Give the motor its own return to the battery, and keep the sensor ground out of that path. Retries only hide the symptom.' },
{ id: 'radio', topic: 'debug', title: 'Reset on transmit', minutes: 10,
  story: 'A battery-powered tracker restarts at random in the field, two or three times an hour. On the lab supply it never fails. Its radio sends a burst every few minutes. The battery connects through 30 cm of thin wire.',
  checks: [
    { t: 'Read the reset cause register after a restart', r: 'It reports a brown-out reset every time.', first: 1, key: 1 },
    { t: 'Scope the 3.3 V rail, triggered on a falling edge', r: 'During a transmit burst the rail dips to 2.6 V for 200 µs.', key: 1 },
    { t: 'Add 470 µF next to the radio', r: 'The dip shrinks to 0.1 V. There are no resets in 500 bursts.', key: 1 },
    { t: 'Power it from the lab supply through the thin wire', r: 'It now resets in the lab too, during bursts.' },
    { t: 'Check the 3.3 V rail with a multimeter', r: 'A steady 3.30 V.', waste: 1 },
    { t: 'Disable the watchdog timer', r: 'It still resets just as often.' },
    { t: 'Roll back to last month’s firmware', r: 'It still resets just as often.', waste: 1 }],
  causes: ['The rail sags during transmit bursts', 'The watchdog is set too short', 'A stack overflow corrupts memory', 'The antenna is mistuned'],
  why: 'The burst draws more current than the thin battery wire can deliver quickly, so the rail falls below the brown-out threshold. Bulk capacitance near the radio carries the burst, and thicker wire helps. The multimeter was too slow to show a 200 µs dip.' },
{ id: 'etch', topic: 'devices', title: 'The failing ring', minutes: 12,
  story: 'Contact resistance failures jump from 1% to 9% of dies in one week. Three etch chambers, A, B and C, run this step. The product design has not changed.',
  checks: [
    { t: 'Overlay the failing dies on a wafer map', r: 'Failures form a ring at the wafer edge. The center is clean.', first: 1, key: 1 },
    { t: 'Split the failures by etch chamber', r: 'Nearly all came through chamber B. A and C are still near 1%.', first: 1, key: 1 },
    { t: 'Review chamber B’s maintenance log', r: 'Its edge ring was replaced the day before failures began. The ring height was not recorded.', key: 1 },
    { t: 'Cross-section failing edge contacts', r: 'The edge contacts are under-etched, with oxide left at the bottom.' },
    { t: 'Check incoming oxide thickness', r: 'It is on target and uniform for all three chambers.' },
    { t: 'Retest failing wafers on another tester', r: 'The same dies fail.' },
    { t: 'Ask design to review the contact layout', r: 'Two days later: no change, and other chambers run it well.', waste: 1 }],
  causes: ['The edge ring in chamber B sits wrong', 'The electrical tester is out of calibration', 'The incoming oxide is too thick', 'The contact design has no margin'],
  why: 'A badly seated edge ring changes the plasma near the wafer edge, so contacts there etch too slowly. Stop chamber B, hold its lots, correct the ring height and confirm with a monitor wafer. Then add ring height to the maintenance checklist.' },
{ id: 'spi', topic: 'debug', title: 'Works slow, fails fast', minutes: 8,
  story: 'A display runs perfectly from a prototype with 5 cm wires. In the product, a 40 cm ribbon cable connects them. At 1 MHz the picture is clean. At 20 MHz random pixels are wrong.',
  checks: [
    { t: 'Find the highest speed that still works', r: 'Errors begin at about 8 MHz and get steadily worse above it.', first: 1, key: 1 },
    { t: 'Scope the clock at the display end', r: 'Strong ringing crosses the logic threshold twice on each edge.', first: 1, key: 1 },
    { t: 'Add a 33 Ω series resistor at the clock driver', r: 'The ringing nearly disappears, and 20 MHz runs clean for an hour.', key: 1 },
    { t: 'Swap in the 5 cm wires', r: 'It works at 20 MHz with no errors.' },
    { t: 'Check the SPI mode against the datasheet', r: 'The clock polarity and phase are correct.' },
    { t: 'Replace the display', r: 'The new display shows the same errors.', waste: 1 },
    { t: 'Rewrite the drawing code', r: 'The same random pixels are wrong.', waste: 1 }],
  causes: ['Reflections on the long clock line', 'The SPI mode is set incorrectly', 'The display is defective', 'The drawing code corrupts memory'],
  why: 'At 40 cm the cable behaves as a transmission line. Reflections ring at the display, which sees extra clock edges and shifts in wrong bits. A series resistor at the driver matches the line. Ground wires between signals would help too.' },
{ id: 'leak', topic: 'debug', title: 'The logger that dies on day three', minutes: 10,
  story: 'A data logger runs for about three days, then stops answering. A power cycle fixes it for another three days. It records a reading every second and uploads once an hour. The network at the site drops out now and then.',
  checks: [
    { t: 'Log free memory once a minute', r: 'It steps down by 2 KB at irregular times and never recovers.', first: 1, key: 1 },
    { t: 'Match the memory steps to the event log', r: 'Every step lines up with a failed upload.', key: 1 },
    { t: 'Force 200 failed uploads in a row', r: 'The logger dies in ten minutes, with the same symptoms.', key: 1 },
    { t: 'Read the reset and fault registers', r: 'No fault is recorded. A memory allocation returned null just before the hang.' },
    { t: 'Check the supply voltage over a day', r: 'It stays within 1% of nominal.' },
    { t: 'Replace the memory card', r: 'It still dies on day three.', waste: 1 },
    { t: 'Schedule a restart every night', r: 'The hang stops, but nobody knows why it happened.', waste: 1 }],
  causes: ['A buffer leaks when an upload fails', 'The memory card is wearing out', 'The supply sags once a day', 'The one-second timer overflows'],
  why: 'The error path returns without freeing its 2 KB upload buffer. Each network dropout leaks a little until allocation fails. Free the buffer on every exit path, handle a failed allocation, and keep the forced-failure run as a regression test. A nightly restart only hides it.' },
{ id: 'adc', topic: 'circuits', title: 'The drifting thermometer', minutes: 10,
  story: 'A temperature probe reads correctly at first, then climbs 4 °C over ten minutes on a bench at constant temperature. The sensor sits on the same small board as a linear regulator that feeds a radio.',
  checks: [
    { t: 'Compare with a separate thermometer', r: 'The room is steady. The air by the board is steady, but the board itself is 4 °C warmer.', first: 1, key: 1 },
    { t: 'View the board with a thermal camera', r: 'The regulator is at 70 °C, and heat spreads through the ground plane to the sensor.', key: 1 },
    { t: 'Turn the radio off and repeat', r: 'The regulator stays cool, and the reading holds within 0.2 °C.', key: 1 },
    { t: 'Measure the ADC reference over time', r: 'It moves by 0.01%, far too little to explain 4 °C.' },
    { t: 'Replace the sensor with a fixed resistor', r: 'The reading is rock steady, so the ADC and code are fine.' },
    { t: 'Average 100 readings instead of 10', r: 'The curve is smoother, but it still climbs 4 °C.', waste: 1 },
    { t: 'Subtract 4 °C in software', r: 'Now it reads 4 °C low at power-up.', waste: 1 }],
  causes: ['Regulator heat reaches the sensor', 'The ADC reference is drifting', 'The sensor is electrically noisy', 'The conversion formula is wrong'],
  why: 'The sensor is measuring correctly, but it measures the board instead of the room. Move it away from the regulator, cut slots in the copper between them, or use a more efficient converter. A fixed offset fails because the error changes with time and load.' }
];
if (typeof module !== 'undefined') module.exports = { TOPICS, TARGETS, BANK, LABS };
