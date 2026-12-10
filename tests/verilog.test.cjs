'use strict';

// Offline Verilog checks: node --test tests/verilog.test.cjs
// Requires Icarus Verilog (iverilog and vvp); no network or OJ submissions.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test, after } = require('node:test');

const script = fs.readFileSync(path.resolve(__dirname, '..', 'FPGAOL-Batch-Submit.user.js'), 'utf8');
const answers = JSON.parse(script.match(/const ANSWERS = (\[[\s\S]*?\]);\s*const ORIGIN/)[1]);
const iverilog = process.env.IVERILOG || (fs.existsSync('D:\\iverilog\\bin\\iverilog.exe') ? 'D:\\iverilog\\bin\\iverilog.exe' : 'iverilog');
const vvp = process.env.VVP || (fs.existsSync('D:\\iverilog\\bin\\vvp.exe') ? 'D:\\iverilog\\bin\\vvp.exe' : 'vvp');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'fpgaol-verilog-'));
after(() => {
  const target = path.resolve(temp), root = path.resolve(os.tmpdir());
  assert.equal(path.dirname(target), root, 'cleanup stays in the system temporary directory');
  assert.ok(path.basename(target).startsWith('fpgaol-verilog-'));
  fs.rmSync(target, { recursive: true, force: true });
});
function command(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', timeout: 15000, windowsHide: true });
  assert.ifError(result.error);
  assert.equal(result.status, 0, [program, ...args].join(' ') + '\n' + result.stdout + result.stderr);
  return result.stdout;
}
function answer(q) {
  const item = answers.find(item => item.q === q);
  assert.ok(item, 'embedded answer exists: Q' + q);
  return item;
}
function check(q, declarations, body) {
  const sourcePath = path.join(temp, 'q' + q + '.v');
  const testPath = path.join(temp, 'q' + q + '-tb.sv');
  const outputPath = path.join(temp, 'q' + q + '.vvp');
  fs.writeFileSync(sourcePath, answer(q).source);
  fs.writeFileSync(testPath, `module tb;
integer checks = 0;
integer i;
${declarations}
task automatic verify(input logic ok, input [8*120-1:0] reason);
  begin
    if (ok !== 1'b1) $fatal(1, "Q${q}: %0s", reason);
    checks = checks + 1;
  end
endtask
task tick;
  begin #2; clk = 1; #1; clk = 0; #1; end
endtask
initial begin
${body}
  $display("PASS Q${q} checks=%0d", checks);
  $finish;
end
endmodule\n`);
  command(iverilog, ['-g2012', '-s', 'tb', '-o', outputPath, sourcePath, testPath]);
  const output = command(vvp, [outputPath]);
  assert.match(output, new RegExp('PASS Q' + q + ' checks=[1-9][0-9]*'));
}

test('all 54 embedded answers compile independently with their declared top modules', () => {
  assert.equal(answers.length, 54);
  for (const item of answers) {
    const input = path.join(temp, 'compile-q' + item.q + '.v');
    const output = path.join(temp, 'compile-q' + item.q + '.vvp');
    fs.writeFileSync(input, item.source);
    command(iverilog, ['-g2012', '-s', item.moduleName || 'top', '-o', output, input]);
  }
});

test('Q48 asynchronous reset, hold during reset and modulo-16 wrap', () => check(48, `
reg clk=0, reset=0;
wire [3:0] q;
top dut(.clk(clk), .reset(reset), .q(q));`, `
  #1; reset=1; #1; verify(q === 4'd0, "reset must act before a clock edge");
  tick; verify(q === 4'd0, "reset holds zero");
  reset=0; #1; verify(q === 4'd0, "reset release does not count");
  for (i=1; i<=34; i=i+1) begin tick; verify(q === (i % 16), "count and wrap"); end
  reset=1; #1; verify(q === 4'd0, "mid-cycle asynchronous reset");
  reset=0; tick; verify(q === 4'd1, "count after reset release");
`));

test('Q49 synchronous reset to one and 1-to-10 wrap', () => check(49, `
reg clk=0, reset=0;
wire [3:0] q;
top dut(.clk(clk), .reset(reset), .q(q));`, `
  #1; reset=1; tick; verify(q === 4'd1, "synchronous reset value");
  reset=0; tick; verify(q === 4'd2, "next count");
  reset=1; #1; verify(q === 4'd2, "reset cannot act between edges");
  tick; verify(q === 4'd1, "reset acts on rising edge");
  reset=0;
  for (i=1; i<=30; i=i+1) begin tick; verify(q === ((i % 10)+1), "1-to-10 cyclic count"); end
`));

test('Q50 enable, synchronous reset and lower-bound wrap', () => check(50, `
reg clk=0, reset=0, en=0;
wire [3:0] q;
reg [3:0] held;
top dut(.clk(clk), .reset(reset), .en(en), .q(q));`, `
  #1; reset=1; tick; verify(q === 4'd5, "reset to minimum even when disabled");
  reset=0; tick; verify(q === 4'd5, "disabled holds");
  en=1; tick; verify(q === 4'd15, "5 wraps to 15");
  for (i=1; i<=25; i=i+1) begin tick; verify(q === (15-(i % 11)), "enabled countdown"); end
  en=0; held=q; repeat (4) tick; verify(q === held, "disable preserves current count");
  reset=1; #1; verify(q === held, "synchronous reset waits for edge");
  tick; verify(q === 4'd5, "reset priority over enable");
`));

test('Q51 four ticks per second, BCD 59-to-00 wrap and fractional reset', () => check(51, `
reg clk=0, reset=0;
wire [7:0] ss;
integer seconds, expected;
top dut(.clk(clk), .reset(reset), .ss(ss));`, `
  #1; reset=1; tick; verify(ss === 8'h00, "reset display");
  reset=0;
  for (i=1; i<=244; i=i+1) begin
    tick; seconds=(i/4)%60; expected=((seconds/10)<<4)|(seconds%10);
    verify(ss === expected, "4Hz divider and BCD range including 59-to-00");
  end
  tick; verify(ss === 8'h01, "partial second keeps display");
  reset=1; #1; verify(ss === 8'h01, "reset is synchronous");
  tick; verify(ss === 8'h00, "reset clears display and divider");
  reset=0;
  repeat (3) begin tick; verify(ss === 8'h00, "fractional progress was cleared"); end
  tick; verify(ss === 8'h01, "four fresh ticks produce one second");
`));

test('Q52 asynchronous reset, load priority, zero-fill shift and hold', () => check(52, `
reg clk=0, areset=0, load=0, ena=0;
reg [3:0] data=0;
wire [3:0] q;
top dut(.clk(clk), .areset(areset), .load(load), .ena(ena), .data(data), .q(q));`, `
  #1; areset=1; #1; verify(q === 4'd0, "asynchronous clear");
  areset=0; load=1; ena=1; data=4'b1101; tick; verify(q === 4'd13, "load wins over shift");
  load=0; tick; verify(q === 4'd6, "first right shift");
  tick; verify(q === 4'd3, "second right shift");
  tick; verify(q === 4'd1, "third right shift");
  tick; verify(q === 4'd0, "zero-fill shift");
  ena=0; data=4'd9; tick; verify(q === 4'd0, "disabled hold");
  load=1; data=4'd12; tick; verify(q === 4'd12, "load without enable");
  load=0; ena=1; tick; verify(q === 4'd6, "enabled shift after load");
  areset=1; #1; verify(q === 4'd0, "mid-cycle asynchronous clear");
  load=1; data=4'd15; tick; verify(q === 4'd0, "reset wins over load");
`));

test('Q53 serial write ordering, asynchronous indexed read and disabled hold', () => check(53, `
reg clk=0, enable=0, S=0, A=0, B=0, C=0;
reg [7:0] pattern;
wire Z;
top dut(.clk(clk), .enable(enable), .S(S), .A(A), .B(B), .C(C), .Z(Z));`, `
  enable=1; repeat (8) tick;
  for (i=0; i<8; i=i+1) begin {A,B,C}=i[2:0]; #1; verify(Z === 1'b0, "all bits cleared by eight serial writes"); end
  pattern=8'hca;
  for (i=7; i>=0; i=i-1) begin S=pattern[i]; tick; end
  for (i=0; i<8; i=i+1) begin {A,B,C}=i[2:0]; #1; verify(Z === pattern[i], "address order A:B:C and serial bit placement"); end
  enable=0; S=1; repeat (8) tick;
  for (i=0; i<8; i=i+1) begin {A,B,C}=i[2:0]; #1; verify(Z === pattern[i], "disable prevents writes"); end
  enable=1; S=1; tick; pattern=8'h95;
  for (i=0; i<8; i=i+1) begin {A,B,C}=i[2:0]; #1; verify(Z === pattern[i], "new bit enters Q0 and old bits move upward"); end
`));

test('Q54 ROM initialization and all asynchronous addresses', () => check(54, `
reg clk=0;
reg [2:0] addr=0;
wire [3:0] q;
top dut(.addr(addr), .q(q));`, `
  for (i=0; i<8; i=i+1) begin addr=i[2:0]; #1; verify(q === i[3:0], "ROM initial content at every address"); end
  for (i=7; i>=0; i=i-1) begin addr=i[2:0]; #1; verify(q === i[3:0], "ROM read changes without clock"); end
`));

test('Q55 RAM initialization, independent addresses and synchronous write/asynchronous read', () => check(55, `
reg clk=0, wr_en=0;
reg [2:0] wr_addr=0, rd_addr=0;
reg [15:0] wr_data=0;
reg [15:0] expected [0:7];
wire [15:0] rd_data;
ram_one_port dut(.clk(clk), .wr_en(wr_en), .wr_addr(wr_addr), .wr_data(wr_data), .rd_addr(rd_addr), .rd_data(rd_data));`, `
  expected[0]=16'h0123; expected[1]=16'h4567; expected[2]=16'h7654; expected[3]=16'h3210;
  expected[4]=16'h1111; expected[5]=16'h2222; expected[6]=16'h3333; expected[7]=16'h4444;
  for (i=0; i<8; i=i+1) begin rd_addr=i[2:0]; #1; verify(rd_data === expected[i], "RAM initial contents"); end
  wr_en=1; wr_addr=3; wr_data=16'habcd; rd_addr=3; #1;
  verify(rd_data === 16'h3210, "write cannot occur before rising edge");
  tick; expected[3]=16'habcd; verify(rd_data === 16'habcd, "same-address read observes committed write");
  rd_addr=7; #1; verify(rd_data === 16'h4444, "asynchronous independent read address");
  wr_addr=1; wr_data=16'h0f0f; rd_addr=3; tick; expected[1]=16'h0f0f;
  verify(rd_data === 16'habcd, "writing another address does not alter current read word");
  rd_addr=1; #1; verify(rd_data === 16'h0f0f, "written word available asynchronously");
  wr_en=0; wr_data=16'hffff; tick; verify(rd_data === 16'h0f0f, "write enable gates storage");
  for (i=0; i<8; i=i+1) begin rd_addr=i[2:0]; #1; verify(rd_data === expected[i], "all other memory words preserved"); end
`));

test('Q56 Moore output, hold/toggle transitions and asynchronous reset to B', () => check(56, `
reg clk=0, areset=0, in=0;
reg expected=1;
wire out;
top dut(.clk(clk), .areset(areset), .in(in), .out(out));`, `
  #1; areset=1; #1; verify(out === 1'b1, "asynchronous reset to B");
  tick; verify(out === 1'b1, "reset holds B");
  areset=0; in=1; tick; verify(out === 1'b1, "input one holds B");
  in=0; #1; verify(out === 1'b1, "Moore output waits for state transition");
  tick; verify(out === 1'b0, "zero toggles B to A");
  in=1; repeat (3) begin tick; verify(out === 1'b0, "one holds A"); end
  in=0; tick; verify(out === 1'b1, "zero toggles A to B");
  expected=1;
  for (i=0; i<16; i=i+1) begin
    in=(i%3)!=0; if (!in) expected=!expected; tick; verify(out === expected, "mixed hold and toggle sequence");
  end
  areset=1; #1; verify(out === 1'b1, "mid-cycle reset restores B");
  in=0; tick; verify(out === 1'b1, "reset priority over toggle");
  areset=0; tick; verify(out === 1'b0, "first transition after reset");
`));