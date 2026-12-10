// ==UserScript==
// @name         FPGAOL Batch Submit Helper
// @name:zh-CN   FPGAOL 批量提交助手
// @namespace    fpgaol-batch-submit-helper
// @version      1.4.0
// @author       quantai1314
// @description  Includes 54 reference answers for Problem50 Q3-Q47 and nine uncategorized problems. Manually start capacity-aware concurrent judging, pause, resume and export results; never auto-submits.
// @description:zh-CN 内置 Problem50 45题及未分类9题，共54题参考答案；手动开始按平台容量并发评测，支持暂停、继续、进度保存和结果导出，不会自动开始提交。
// @match        https://fpgaol.420labs.org/problems*
// @run-at       document-idle
// @grant        none
// @noframes
// @license      MIT
// @homepageURL  https://github.com/quantai1314/fpgaol-batch-submit
// @supportURL   https://github.com/quantai1314/fpgaol-batch-submit/issues
// @source       https://raw.githubusercontent.com/quantai1314/fpgaol-batch-submit/main/FPGAOL-Batch-Submit.user.js
// @downloadURL  https://update.greasyfork.org/scripts/603850/FPGAOL%20Batch%20Submit%20Helper.user.js
// @updateURL    https://update.greasyfork.org/scripts/603850/FPGAOL%20Batch%20Submit%20Helper.meta.js
// ==/UserScript==

/*
 * Copyright (c) 2026 FPGAOL Batch Submit Helper contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

(() => {
  'use strict';
  if (location.origin !== 'https://fpgaol.420labs.org' || !/^\/problems\/?$/.test(location.pathname) || window.top !== window.self) return;
  const marker = 'fpgaol-batch-bootstrap-v1:';
  const existing = window.FPGAOLBatch;
  if (existing?.marker === 'fpgaol-batch-v1:') { existing.show(); return; }
  if (window.FPGAOLBatchBootstrap?.marker === marker) return;

  // Keep a synchronous guard while the site's scripts are still loading.
  const bootstrap = { marker, version: '1.2.0', ready: null };
  window.FPGAOLBatchBootstrap = bootstrap;
  bootstrap.ready = (async () => {
    const deadline = Date.now() + 15000;
    while (!document.body || typeof window.API?.get !== 'function' || typeof window.API?.post !== 'function') {
      if (Date.now() >= deadline) throw new Error('页面在15秒内未准备好，请等待题目页加载完成后刷新重试。');
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    // A console script may have installed its own controller during the wait.
    if (window.FPGAOLBatch?.marker === 'fpgaol-batch-v1:') { window.FPGAOLBatch.show(); return; }
    installBatch();
    if (window.FPGAOLBatch?.ready) await window.FPGAOLBatch.ready;
  })().catch(error => {
    console.error('FPGAOL 批量提交助手启动失败：', error?.message || error);
  }).finally(() => {
    if (window.FPGAOLBatchBootstrap === bootstrap) delete window.FPGAOLBatchBootstrap;
  });

  function installBatch() {
    'use strict';
    const VERSION = '1.4.0';
    const ANSWER_VERSION = 'e879ba26bfe73f657a03e4f23f33b19ddfa874cf12ebcab0eb4834f8ea601b82';
    // Keep one account key across this append-only expansion so old clients fail safely.
    const STORAGE_VERSION = 'b5bcbfaecd964bd6355d43ded57d4952e734857cceb1cf840fd415306aea91c2';
    const LEGACY_COUNT = 45;
    const ANSWERS = [
    {
      "q": 3,
      "id": "problem50-p103",
      "name": "信号直连",
      "source": "module top(\n    input in,\n    output out\n);\n    assign out = in;  // 将输入信号in直接赋给输出信号out\nendmodule\n"
    },
    {
      "q": 4,
      "id": "problem50-p104",
      "name": "多个端口的连线",
      "source": "module top( \n    input a,b,c,\n    output w,x,y,z \n);\n    // 请用户在下方编辑代码\n    assign w = a;\n    assign x = b;\n    assign y = b;\n    assign z = c;\nendmodule\n"
    },
    {
      "q": 5,
      "id": "problem50-p105",
      "name": "非门",
      "source": "module top( input in, output out );\n// 请用户在下方编辑代码\nassign out = ~in;\n//用户编辑到此为止\nendmodule\n"
    },
    {
      "q": 6,
      "id": "problem50-p106",
      "name": "与门",
      "source": "module top(\n  input a, \n  input b,\n  output out );\n// 请用户在下方编辑代码\n    assign out = a & b;\n//用户编辑到此为止\nendmodule\n"
    },
    {
      "q": 7,
      "id": "problem50-p107",
      "name": "或非门",
      "source": "module top( \n    input a, \n    input b, \n    output out );\n// 请用户在下方编辑代码\n    assign out = ~(a | b);\n//用户编辑到此为止\nendmodule\n"
    },
    {
      "q": 8,
      "id": "problem50-p108",
      "name": "同或门",
      "source": "module top( \n    input a, \n    input b, \n    output out );\n// 请用户在下方编辑代码\n    assign out = (a & b) | (~a & ~b);\n//用户编辑到此为止\nendmodule\n"
    },
    {
      "q": 9,
      "id": "problem50-p109",
      "name": "线网型中间信号",
      "source": "module top(\n    input a, b, c, d,\n    output out, out_n\n);\n\n    wire ab, cd;\n    assign ab = a & b;\n    assign cd = c & d;\n    assign out = ab | cd;\n    assign out_n = ~out;           \nendmodule\n"
    },
    {
      "q": 10,
      "id": "problem50-p110",
      "name": "向量与单个位",
      "source": "module top ( \n    input wire [2:0] vec,\n    output wire [2:0] outv,\n    output wire o2,\n    output wire o1,\n    output wire o0);\n// Module body starts after module declaration\n// 请用户在下方编辑代码\nassign outv = vec;\nassign o2 = vec[2];\nassign o1 = vec[1];\nassign o0 = vec[0];\n// 用户编辑到此为止\nendmodule\n"
    },
    {
      "q": 11,
      "id": "problem50-p111",
      "name": "拆分高低字节",
      "source": "`default_nettype none     // Disable implicit nets. Reduces some types of bugs.\nmodule top( \n    input   wire    [15:0]  in,\n    output  wire    [7:0]   out_hi,\n    output  wire    [7:0]   out_lo \n);\n    // Write your code here\nassign    out_hi = in[15:8];\nassign    out_lo = in[7:0];\n\nendmodule\n"
    },
    {
      "q": 12,
      "id": "problem50-p112",
      "name": "字节顺序翻转",
      "source": "module top(\n  input [31:0] in,\n  output [31:0] out\n);\n  assign out[31:24] = in[7:0];\n  assign out[23:16] = in[15:8];\n  assign out[15:8] = in[23:16];\n  assign out[7:0] = in[31:24];\nendmodule\n"
    },
    {
      "q": 13,
      "id": "problem50-p113",
      "name": "按位运算与逻辑运算",
      "source": "module top( \n    input [2:0] a,\n    input [2:0] b,\n    output [2:0] out_or_bitwise,\n    output out_or_logical,\n    output [5:0] out_not\n);\n    // Write your code here\n    assign out_or_bitwise=a|b;\n    assign out_or_logical=(|a)||(|b);\n    assign out_not[2:0]=~a;\n    assign out_not[5:3]=~b;\nendmodule\n"
    },
    {
      "q": 14,
      "id": "problem50-p114",
      "name": "四位归约运算",
      "source": "module top( \n    input [3:0] in,\n    output out_and,\n    output out_or,\n    output out_xor\n);\n    assign out_and = in[0] & in[1] & in[2] & in[3];\n    assign out_or = in[0] | in[1] | in[2] | in[3];\n    assign out_xor = in[0] ^ in[1] ^ in[2] ^ in[3];\nendmodule\n"
    },
    {
      "q": 15,
      "id": "problem50-p115",
      "name": "向量拼接与拆分",
      "source": "module top (\n    input [4:0] a, b, c, d, e, f,\n    output [7:0] w, x, y, z );\n    // assign { ... } = { ... };\n    assign z = {e[0:0],f[4:0], 2'b11};\n    assign y = {d[3:0],e[4:1]};\n    assign x = {b[1:0],c[4:0], d[4:4]};\n    assign w = {a[4:0],b[4:2]};\nendmodule\n"
    },
    {
      "q": 16,
      "id": "problem50-p116",
      "name": "八位向量翻转",
      "source": "module top( \n    input [7:0] in,\n    output [7:0] out\n);\nassign out = {in[0], in[1], in[2], in[3], in[4], in[5], in[6], in[7]};\nendmodule\n"
    },
    {
      "q": 17,
      "id": "problem50-p117",
      "name": "符号位扩展",
      "source": "module top (\n    input [7:0] in,\n    output [31:0] out );\n    assign out = {{24{in[7]}}, in};\nendmodule\n"
    },
    {
      "q": 18,
      "id": "problem50-p118",
      "name": "两两同或矩阵",
      "source": "module top (\n    input a, b, c, d, e,\n    output [24:0] out );\nassign out = ~{{5{a}},{5{b}},{5{c}},{5{d}},{5{e}}} ^ {5{a,b,c,d,e}};\nendmodule\n"
    },
    {
      "q": 19,
      "id": "problem50-p119",
      "name": "例化双输入模块",
      "source": "module top(\n  input     a,\n  input     b,\n  output    out\n);\n  \n// 请用户在下方编辑代码\nmod_a u1(\n  .in1(a),\n  .in2(b),\n  .out(out)\n);\n\n\n//用户编辑到此为止\nendmodule\n\n\nmodule mod_a ( \n  input     in1, \n  input     in2, \n  output    out \n);\nassign out = in1 & in2;\nendmodule\n"
    },
    {
      "q": 20,
      "id": "problem50-p120",
      "name": "按位置连接模块端口",
      "source": "module mod_a(\n    output out1, out2,\n    input in1,in2,in3,in4);\n    assign out1 = in1 & in2 & in3 & in4;    //这只是一个简单的示例\n    assign out2 = in1 | in2 | in3 | in4;    //这只是一个简单的示例\nendmodule\n\n\nmodule top( \n    input a, \n    input b, \n    input c,\n    input d,\n    output out1,\n    output out2\n);\n// 请用户在下方编辑代码\nmod_a u1(out1, out2, a, b, c, d);\n// 用户编辑到此为止\nendmodule\n"
    },
    {
      "q": 21,
      "id": "problem50-p121",
      "name": "按名称连接模块端口",
      "source": "module mod_a (\n    output   out1   ,\n    output   out2   ,\n    input    in1    ,\n    input    in2    ,\n    input    in3    ,\n    input    in4\n);\n    assign out1 = in1 & in2 & in3 & in4;    //这只是一个简单的示例\n    assign out2 = in1 | in2 | in3 | in4;    //这只是一个简单的示例\nendmodule\n\nmodule top ( \n    input   a   ,\n    input   b   ,\n    input   c   ,\n    input   d   ,\n    output  out1,\n    output  out2\n);\n    //Write your code here\n    mod_a u1(\n    .out1(out1),\n    .out2(out2),\n    .in1(a),\n    .in2(b),\n    .in3(c),\n    .in4(d)\n);\nendmodule\n"
    },
    {
      "q": 22,
      "id": "problem50-p122",
      "name": "三级一位寄存器链",
      "source": "module my_dff(input clk,input d,output reg q);\n    always@(posedge clk)\n        q <= d;\nendmodule\n\nmodule top ( input clk, input d, output q );\n // Write your code here\nwire t1, t2;\nmy_dff dff1(clk, d, t1);\nmy_dff dff2(clk, t1, t2);\nmy_dff dff3(clk, t2, q);\nendmodule\n"
    },
    {
      "q": 23,
      "id": "problem50-p123",
      "name": "可选择延迟的八位寄存器链",
      "source": "module my_dff8(\n  input clk,\n  input [7:0] d,\n  output reg [7:0] q\n);\n    always@(posedge clk)\n        q <= d;\nendmodule\n\n\nmodule top(\n  input clk,\n  input [7:0] d,\n  input [1:0] sel,\n  output reg [7:0] q\n);\n  // Write your code here\nwire [7:0] t1;\nwire [7:0] t2;\nwire [7:0] t3;\nreg [7:0] t4;\n\nmy_dff8 dff1(clk, d, t1);\nmy_dff8 dff2(clk, t1, t2);\nmy_dff8 dff3(clk, t2, t3);\n\nalways@(*) begin\ncase(sel)\n    2'b00: t4 = d;\n    2'b01: t4 = t1;\n    2'b10: t4 = t2;\n    2'b11: t4 = t3;\nendcase\n\nq = t4;\nend\nendmodule\n"
    },
    {
      "q": 24,
      "id": "problem50-p124",
      "name": "用十六位加法器构造三十二位加法器",
      "source": "module add16 ( input[15:0] a, input[15:0] b, input cin, output[15:0] sum, output cout );\n    assign {cout,sum} = a + b + cin;\nendmodule\n\nmodule top(\n    input [31:0] a,\n    input [31:0] b,\n    output [31:0] sum\n);\n  wire [15:0] sum_0, sum_1;\n  wire cout_0;\n  add16 add16_0(\n    .a(a[15:0]),\n    .b(b[15:0]),\n    .cin(1'b0),\n    .sum(sum[15:0]),\n    .cout(cout_0)\n  );\n  add16 add16_1(\n    .a(a[31:16]),\n    .b(b[31:16]),\n    .cin(cout_0),\n    .sum(sum[31:16]),\n    .cout()\n  );\nendmodule\n"
    },
    {
      "q": 25,
      "id": "problem50-p125",
      "name": "全加器与层次化加法器",
      "source": "module top (\n    input [31:0] a,\n    input [31:0] b,\n    output [31:0] sum);\n    wire cout0,cout1;\n\nadd16 add_0(\n    .a(a[15:0]),\n    .b(b[15:0]),\n    .cin(1'b0),\n    .sum(sum[15:0]),\n    .cout(cout0)\n    );\n\nadd16 add_1(\n    .a(a[31:16]),\n    .b(b[31:16]),\n    .cin(cout0),\n    .sum(sum[31:16]),\n    .cout(cout1)\n);\nendmodule\n\nmodule add1 ( input a, input b, input cin,   output sum, output cout );\n// Full adder module here\nassign sum = a ^ b ^ cin;  \nassign cout = (a & b) | (cin & (a ^ b));\nendmodule\n\nmodule add16 ( input[15:0] a, input[15:0] b, input cin, output[15:0] sum, output cout);\nwire c1,c2,c3,c4,c5,c6,c7,c8,c9,c10,c11,c12,c13,c14,c15;\n\nadd1 inst_0(.a(a[0]),.b(b[0]),.cin(cin),.sum(sum[0]),.cout(c1));\nadd1 inst_1(.a(a[1]),.b(b[1]),.cin(c1),.sum(sum[1]),.cout(c2));\nadd1 inst_2(.a(a[2]),.b(b[2]),.cin(c2),.sum(sum[2]),.cout(c3));\nadd1 inst_3(.a(a[3]),.b(b[3]),.cin(c3),.sum(sum[3]),.cout(c4));\nadd1 inst_4(.a(a[4]),.b(b[4]),.cin(c4),.sum(sum[4]),.cout(c5));\nadd1 inst_5(.a(a[5]),.b(b[5]),.cin(c5),.sum(sum[5]),.cout(c6));\nadd1 inst_6(.a(a[6]),.b(b[6]),.cin(c6),.sum(sum[6]),.cout(c7));\nadd1 inst_7(.a(a[7]),.b(b[7]),.cin(c7),.sum(sum[7]),.cout(c8));\nadd1 inst_8(.a(a[8]),.b(b[8]),.cin(c8),.sum(sum[8]),.cout(c9));\nadd1 inst_9(.a(a[9]),.b(b[9]),.cin(c9),.sum(sum[9]),.cout(c10));\nadd1 inst_10(.a(a[10]),.b(b[10]),.cin(c10),.sum(sum[10]),.cout(c11));\nadd1 inst_11(.a(a[11]),.b(b[11]),.cin(c11),.sum(sum[11]),.cout(c12));\nadd1 inst_12(.a(a[12]),.b(b[12]),.cin(c12),.sum(sum[12]),.cout(c13));\nadd1 inst_13(.a(a[13]),.b(b[13]),.cin(c13),.sum(sum[13]),.cout(c14));\nadd1 inst_14(.a(a[14]),.b(b[14]),.cin(c14),.sum(sum[14]),.cout(c15));\nadd1 inst_15(.a(a[15]),.b(b[15]),.cin(c15),.sum(sum[15]),.cout(cout));\nendmodule\n"
    },
    {
      "q": 26,
      "id": "problem50-p126",
      "name": "进位选择加法器",
      "source": "module add16 ( \n    input[15:0] a, \n    input[15:0] b, \n    input cin, \n    output[15:0] sum, \n    output cout \n);\n    assign {cout,sum} = a + b + cin;\nendmodule\n\nmodule top(\n    input [31:0] a,\n    input [31:0] b,\n    output [31:0] sum\n);\nwire cout0;\nwire [15:0] sum0, sum1;\nreg [15:0] sum2;\n    add16 add16_0(\n        .a(a[15:0]),\n        .b(b[15:0]),\n        .cin(1'b0),\n        .sum(sum[15:0]),\n        .cout(cout0)\n    );\n    add16 add16_1(\n        .a(a[31:16]),\n        .b(b[31:16]),\n        .cin(1'b0),\n        .sum(sum0),\n        .cout()\n    );\n    add16 add16_2(\n        .a(a[31:16]),\n        .b(b[31:16]),\n        .cin(1'b1),\n        .sum(sum1),\n        .cout()\n    );\n    always @(*) begin\n    case (cout0)\n        1'b0: sum2 = sum0;\n        1'b1: sum2 = sum1;\n    endcase\nend\n    assign sum[31:16] = sum2;\nendmodule\n"
    },
    {
      "q": 27,
      "id": "problem50-p127",
      "name": "共用加法器的加减运算",
      "source": "module add16 ( input[15:0] a, input[15:0] b, input cin, output[15:0] sum, output cout );\n    assign {cout,sum} = a + b + cin;\nendmodule\nmodule top(\n    input [31:0] a,\n    input [31:0] b,\n    input sub,\n    output [31:0] sum\n);\nwire cout0, cout1;\nreg [31:0] ins;\nalways @(*) begin\n    case (sub)\n        1'b0: ins = b;\n        1'b1: ins = ~b;\n    endcase\nend\n\nadd16 add0(a[15:0], ins[15:0], sub, sum[15:0], cout0);\nadd16 add1(a[31:16], ins[31:16], cout0, sum[31:16], cout1);\nendmodule\n"
    },
    {
      "q": 28,
      "id": "problem50-p128",
      "name": "用连续赋值和组合过程块实现与门",
      "source": "module top(\n    input a, \n    input b,\n    output wire out_assign,\n    output reg out_alwaysblock\n);\nalways @(*) begin\nout_alwaysblock = a & b;\nend\n\nassign out_assign = a & b;\nendmodule\n"
    },
    {
      "q": 29,
      "id": "problem50-p129",
      "name": "异或结果的组合输出与寄存输出",
      "source": "module top(\n    input clk,\n    input a,\n    input b,\n    output wire out_assign,\n    output reg out_always_comb,\n    output reg out_always_ff   \n);\n// 请用户在下方编辑代码\nassign out_assign = a ^ b;\nalways @(*) begin\n    out_always_comb = a ^ b;\nend\nalways @(posedge clk) begin\n    out_always_ff <= a ^ b;\nend\n//用户编辑到此为止\nendmodule\n"
    },
    {
      "q": 30,
      "id": "problem50-p130",
      "name": "两种写法的条件选择器",
      "source": "module top(\n    input a,\n    input b,\n    input sel_b1,\n    input sel_b2,\n    output wire out_assign,\n    output reg out_always); \n// 请用户在下方编辑代码\nassign out_assign = sel_b1 & sel_b2 ? b : a;\nalways @(*) begin\n    if (sel_b1 & sel_b2) \n        out_always = b;\n    else \n        out_always = a;\nend\n//用户编辑到此为止\nendmodule\n"
    },
    {
      "q": 31,
      "id": "problem50-p131",
      "name": "补全组合逻辑，消除锁存",
      "source": "module top (\n    input       cpu_overheated      ,\n    output  reg shut_off_computer   ,\n    input       arrived             ,\n    input       gas_tank_empty      ,\n    output  reg keep_driving\n);\n    // Edit the code below\nalways @(*) begin\n    if (cpu_overheated) \n        shut_off_computer = 1;\n    else\n        shut_off_computer = 0;\n    if (arrived) \n        keep_driving = 0;\n    else\n        keep_driving = ~gas_tank_empty;\n    \nend\nendmodule\n"
    },
    {
      "q": 32,
      "id": "problem50-p132",
      "name": "四位数据六选一选择器",
      "source": "module top ( \n    input [2:0] sel, \n    input [3:0] data0,\n    input [3:0] data1,\n    input [3:0] data2,\n    input [3:0] data3,\n    input [3:0] data4,\n    input [3:0] data5,\n    output reg [3:0] out   );//\n    always@(*) begin  // This is a combinational circuit\n        case(sel)\n            3'b000: out = data0;\n            3'b001: out = data1;\n            3'b010: out = data2;\n            3'b011: out = data3;\n            3'b100: out = data4;\n            3'b101: out = data5;\n            default: out = 4'b0000;\n        endcase\n    end\n\nendmodule\n"
    },
    {
      "q": 33,
      "id": "problem50-p133",
      "name": "低位优先的四位编码器",
      "source": "module top(\n  input [3:0] in,\n  output reg [1:0] pos\n);\n  // Write your code here\nalways @(*) begin\n    if(in[0] == 1'b1) \n      pos = 2'd0;\n    else if(in[1] == 1'b1) \n      pos = 2'd1;\n    else if(in[2] == 1'b1) \n      pos = 2'd2;\n    else if(in[3] == 1'b1) \n      pos = 2'd3;\n    else \n      pos = 2'd0;\nend\nendmodule\n"
    },
    {
      "q": 34,
      "id": "problem50-p134",
      "name": "使用 casez 的八位优先编码器",
      "source": "module top (\n    input [7:0] in,\n    output reg [2:0] pos  );\n    always @(*) begin\n        casez (in[7:0])\n        8'bzzzzzzz1: pos = 3'b000;\n        8'bzzzzzz1z: pos = 3'b001;\n        8'bzzzzz1zz: pos = 3'b010;\n        8'bzzzz1zzz: pos = 3'b011;\n        8'bzzz1zzzz: pos = 3'b100;\n        8'bzz1zzzzz: pos = 3'b101;\n        8'bz1zzzzzz: pos = 3'b110;\n        8'b1zzzzzzz: pos = 3'b111;\n        default: pos = 3'b000;\n        endcase\n    end\nendmodule\n"
    },
    {
      "q": 35,
      "id": "problem50-p135",
      "name": "PS/2 方向键扫描码译码",
      "source": "module top (\n    input [15:0] scancode,\n    output reg left,\n    output reg down,\n    output reg right,\n    output reg up  ); \n    always @(*) begin\n        up = 1'b0; down = 1'b0; left = 1'b0; right = 1'b0;\n        case (scancode)\n            16'he075: up = 1'b1;\n            16'he072: down = 1'b1;\n            16'he06B: left = 1'b1;\n            16'he074: right = 1'b1;\n            default: ;\n        endcase\n        end\nendmodule\n"
    },
    {
      "q": 36,
      "id": "problem50-p136",
      "name": "四个无符号八位数的最小值",
      "source": "module top (\n    input [7:0] a, b, c, d,\n    output [7:0] min);\n    assign min = (a < b) ? ((a < c) ? ((a < d) ? a : d) : ((c < d) ? c : d)) : ((b < c) ? ((b < d) ? b : d) : ((c < d) ? c : d));\nendmodule\n"
    },
    {
      "q": 37,
      "id": "problem50-p137",
      "name": "八位数据的偶校验位",
      "source": "module top (\n    input [7:0] in,\n    output parity); \n    assign parity = ^in;\nendmodule\n"
    },
    {
      "q": 38,
      "id": "problem50-p138",
      "name": "一位上升沿 D 触发器",
      "source": "module top (\n    input clk,    // Clocks are used in sequential circuits\n    input d,\n    output reg q );//\n    // Use a clocked always block\n    //   copy d to q at every positive edge of clk\n    //   Clocked always blocks should use non-blocking assignments\n    always @(posedge clk) begin\n        q <= d;\n    end\nendmodule\n"
    },
    {
      "q": 39,
      "id": "problem50-p139",
      "name": "八位上升沿寄存器",
      "source": "module top (\n    input               clk,\n    input [7:0]         d,\n    output reg [7:0]    q\n);\n// 请用户在下方编辑代码\n\nalways @(posedge clk ) begin\n    q <= d;\nend\n\n//用户编辑到此为止\nendmodule\n"
    },
    {
      "q": 40,
      "id": "problem50-p140",
      "name": "高有效同步复位寄存器",
      "source": "module top (\n    input clk,\n    input reset,            // Synchronous reset\n    input [7:0] d,\n    output reg [7:0] q\n);\n    always @(posedge clk) begin\n        if (reset) begin\n            q <= 0;\n        end else begin\n            q <= d;\n        end\n    end\nendmodule\n"
    },
    {
      "q": 41,
      "id": "problem50-p141",
      "name": "下降沿同步复位寄存器",
      "source": "module top (\n    input               clk     ,\n    input               reset   ,\n    input       [7:0]   d       ,\n    output  reg [7:0]   q\n);\n    // Write your code here\n    always @(negedge clk) begin\n        if (reset) begin\n            q <= 8'h34;\n        end\n        else begin\n            q <= d;\n        end\n    end\nendmodule\n"
    },
    {
      "q": 42,
      "id": "problem50-p142",
      "name": "高有效异步复位寄存器",
      "source": "module top (\n    input clk,\n    input areset,   // active high asynchronous reset\n    input [7:0] d,\n    output reg [7:0] q\n);\n// Write your code here\nalways@(posedge clk or posedge areset)\nbegin\n    if(areset) \n        q <= 0;\n    else\n        q <= d;\nend\n\nendmodule\n"
    },
    {
      "q": 43,
      "id": "problem50-p143",
      "name": "按字节使能的十六位寄存器",
      "source": "module top (\n    input wire clk,          \n    input wire resetn,        \n    input wire [1:0] byteena,     \n    input wire [15:0] d,     \n    output reg [15:0] q      \n);\n\nalways @(posedge clk) begin\n    if (!resetn) begin\n        q <= 16'b0; \n    end else begin\n        if (byteena[0]) begin\n            q[7:0] <= d[7:0]; \n        end\n        if (byteena[1]) begin\n            q[15:8] <= d[15:8]; \n        end\n    end\nend\n\nendmodule\n"
    },
    {
      "q": 44,
      "id": "problem50-p144",
      "name": "异或反馈触发器",
      "source": "module top (\n    input clk,\n    input in,\n    output reg out\n);\n    initial out = 1'b0;\n    always @(posedge clk) begin\n        out <= in ^ out;\n    end\nendmodule\n"
    },
    {
      "q": 45,
      "id": "problem50-p145",
      "name": "三个反馈触发器的组合输出",
      "source": "module top (\n    input clk,\n    input x,\n    output z\n);\n    reg a, b, c;\n    initial begin\n        a = 1'b0;\n        b = 1'b0;\n        c = 1'b0;\n    end\n    always @(posedge clk) begin\n        a <= x ^ a;\n        b <= x & ~b;\n        c <= x | ~c;\n    end\n    assign z = ~(a | b | c);\nendmodule\n"
    },
    {
      "q": 46,
      "id": "problem50-p146",
      "name": "输入上升沿检测",
      "source": "module top (\n    input  clk,   \n    input  in,    \n    output  out    \n);\n\nreg in_prev, a; \n\ninitial begin\n    in_prev = 1'b0; \nend\n\nalways @(posedge clk) begin\n    if (in == 1'b1 && in_prev == 1'b0) begin\n        a <= 1'b1; \n    end else begin\n        a <= 1'b0;\n    end\n    in_prev <= in; \nend\nassign out = a; \nendmodule\n"
    },
    {
      "q": 47,
      "id": "problem50-p147",
      "name": "输入双边沿检测",
      "source": "module top (\n    input  clk,   \n    input  in,    \n    output  out    \n);\n\nreg in_prev, a; \n\ninitial begin\n    in_prev = 1'b0; \nend\n\nalways @(posedge clk) begin\n    if (in == 1'b1 && in_prev == 1'b0) begin\n        a <= 1'b1; \n    end else if (in == 1'b0 && in_prev == 1'b1) begin\n        a <= 1'b1; \n    end else begin\n        a <= 1'b0;\n    end\n    in_prev <= in; \nend\nassign out = a; \nendmodule\n"
    },
    {
      "q": 48,
      "id": "problem50-p148",
      "name": "异步复位模十六计数器",
      "source": "module top(input wire clk, input wire reset, output reg [3:0] q);\n    always @(posedge clk or posedge reset) begin\n        if (reset) q <= 4'd0;\n        else q <= q + 4'd1;\n    end\nendmodule"
    },
    {
      "q": 49,
      "id": "problem50-p149",
      "name": "一至十循环计数器",
      "source": "module top(input wire clk, input wire reset, output reg [3:0] q);\n    always @(posedge clk) begin\n        if (reset || q == 4'd10) q <= 4'd1;\n        else q <= q + 4'd1;\n    end\nendmodule"
    },
    {
      "q": 50,
      "id": "problem50-p150",
      "name": "带使能的递减计数器",
      "source": "module top #(parameter [3:0] INIT_VAL = 4'd15, MIN_VAL = 4'd5)(\n    input wire clk, input wire reset, input wire en, output reg [3:0] q\n);\n    always @(posedge clk) begin\n        if (reset) q <= MIN_VAL;\n        else if (en) q <= (q == MIN_VAL) ? INIT_VAL : q - 4'd1;\n    end\nendmodule"
    },
    {
      "q": 51,
      "id": "problem50-p151",
      "name": "四赫兹 BCD 秒表",
      "source": "module top(input wire clk, input wire reset, output wire [7:0] ss);\n    reg [3:0] tens, ones;\n    reg [1:0] count;\n    assign ss = {tens, ones};\n    always @(posedge clk) begin\n        if (reset) begin\n            count <= 0;\n            tens <= 0;\n            ones <= 0;\n        end else begin\n            count <= count + 2'd1;\n            if (count == 2'd3) begin\n                if (ones == 4'd9) begin\n                    ones <= 0;\n                    tens <= tens == 4'd5 ? 4'd0 : tens + 4'd1;\n                end else ones <= ones + 4'd1;\n            end\n        end\n    end\nendmodule"
    },
    {
      "q": 52,
      "id": "problem50-p152",
      "name": "可加载的四位右移寄存器",
      "source": "module top(input wire clk, input wire areset, input wire load,\n           input wire ena, input wire [3:0] data, output reg [3:0] q);\n    always @(posedge clk or posedge areset) begin\n        if (areset) q <= 4'd0;\n        else if (load) q <= data;\n        else if (ena) q <= {1'b0, q[3:1]};\n    end\nendmodule"
    },
    {
      "q": 53,
      "id": "problem50-p153",
      "name": "移位写入与随机读取存储器",
      "source": "module top(input wire clk, input wire enable, input wire S,\n           input wire A, input wire B, input wire C, output wire Z);\n    reg [7:0] Q;\n    always @(posedge clk) begin\n        if (enable) Q <= {Q[6:0], S};\n    end\n    assign Z = Q[{A, B, C}];\nendmodule"
    },
    {
      "q": 54,
      "id": "problem50-p154",
      "name": "八字四位只读存储器",
      "source": "module top(input wire [2:0] addr, output wire [3:0] q);\n    reg [3:0] mem [7:0];\n    integer i;\n    initial begin\n        for (i = 0; i < 8; i = i + 1)\n            mem[i] = i[3:0];\n    end\n    assign q = mem[addr];\nendmodule"
    },
    {
      "q": 55,
      "id": "problem50-p155",
      "name": "八字十六位简单双端口 RAM",
      "source": "module ram_one_port(\n    input wire clk, input wire wr_en, input wire [2:0] wr_addr,\n    input wire [15:0] wr_data, input wire [2:0] rd_addr,\n    output wire [15:0] rd_data\n);\n    reg [15:0] mem [7:0];\n    initial begin\n        mem[0] = 16'h0123;\n        mem[1] = 16'h4567;\n        mem[2] = 16'h7654;\n        mem[3] = 16'h3210;\n        mem[4] = 16'h1111;\n        mem[5] = 16'h2222;\n        mem[6] = 16'h3333;\n        mem[7] = 16'h4444;\n    end\n    always @(posedge clk) begin\n        if (wr_en) mem[wr_addr] <= wr_data;\n    end\n    assign rd_data = mem[rd_addr];\nendmodule",
      "moduleName": "ram_one_port"
    },
    {
      "q": 56,
      "id": "problem50-p156",
      "name": "两状态摩尔型状态机",
      "source": "module top(input wire clk, input wire areset, input wire in, output wire out);\n    parameter A = 1'b0, B = 1'b1;\n    reg state, next_state;\n\n    always @(*) begin\n        case (state)\n            A: next_state = in ? A : B;\n            B: next_state = in ? B : A;\n            default: next_state = B;\n        endcase\n    end\n\n    always @(posedge clk or posedge areset) begin\n        if (areset) state <= B;\n        else state <= next_state;\n    end\n\n    assign out = (state == B);\nendmodule"
    }
    ];
    const ORIGIN = 'https://fpgaol.420labs.org';
    const PREFIX = 'fpgaol-batch-v1:';
    const POLL_MS = 2000;
    const RESULT_POLL_MS = 1000;
    const RESULT_TIMEOUT_MS = 30000;
    const JOB_TIMEOUT_MS = 10 * 60 * 1000;
    const REQUEST_TIMEOUT_MS = 30000;
    const DONE = new Set(['passed', 'failed']);
    const ACTIVE = new Set(['queued', 'running', 'planned', 'built']);
    const UNCERTAIN = new Set(['submitting', 'uncertain']);
    const existing = window.FPGAOLBatch;
    if (existing?.marker === PREFIX) {
      existing.show();
      console.info('FPGAOL 批量面板已存在，本次没有启动新队列。');
      return;
    }
    if (location.origin !== ORIGIN || !/^\/problems\/?$/.test(location.pathname)) {
      console.error('请先登录并打开 https://fpgaol.420labs.org/problems，再粘贴脚本。');
      return;
    }
    if (existing || typeof window.API?.get !== 'function' || typeof window.API?.post !== 'function') {
      console.error('页面 API 尚未就绪或控制器名称被占用，请刷新题目页后重试。');
      return;
    }
  
    const api = window.API;
    const prepared = new Map();
    const pendingPosts = new Map();
    const rows = new Map();
    let account = null;
    let key = '';
    let state = null;
    let flight = null;
    let preparing = null;
    let ready = false;
    let pauseRequested = false;
    let ownsLock = false;
    let capacitySnapshot = null;
    let notice = '正在进行只读预检，尚未提交任何代码。';
    let readCount = 0;
  
    const clone = value => JSON.parse(JSON.stringify(value));
    const now = () => new Date().toISOString();
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const message = error => String(error?.message || error || '未知错误');
    const fail = text => { throw new Error(text); };
    const node = (tag, text = '', parent = null) => {
      const element = document.createElement(tag);
      element.textContent = text;
      if (parent) parent.appendChild(element);
      return element;
    };
    const host = node('section');
    host.id = 'fpgaol-batch-panel';
    host.setAttribute('aria-label', 'FPGAOL 批量提交');
    // The small isolated panel leaves the site's own layout and styles alone.
    const view = host.attachShadow({ mode: 'open' });
    const style = node('style', `
      :host{display:block;position:fixed;right:16px;bottom:16px;width:min(760px,calc(100vw - 32px));z-index:2147483000;color:#17333c;font:14px/1.5 system-ui,sans-serif}
      *{box-sizing:border-box}.panel{background:#fff;border:1px solid #b9d2d8;border-radius:12px;box-shadow:0 8px 40px #1234;padding:16px}
      h2{font-size:18px;margin:0}p{margin:8px 0}.muted{color:#526b72;font-size:12px}.actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
      button{font:inherit;border:1px solid #bad0d5;border-radius:6px;padding:6px 10px;background:#f5f9fa;color:#17333c;cursor:pointer}
      button.primary{background:#156c82;color:#fff;border-color:#156c82}button:disabled{opacity:.5;cursor:default}button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid #cc7700;outline-offset:2px}
      progress{width:100%;height:12px;accent-color:#156c82}.notice{white-space:pre-wrap;overflow-wrap:anywhere;border-left:3px solid #156c82;padding-left:10px}
      .scroll{max-height:32vh;overflow:auto;border-top:1px solid #dce7ea;margin-top:10px}table{border-collapse:collapse;width:100%}th,td{text-align:left;border-bottom:1px solid #e5ecee;padding:7px 6px;vertical-align:top}th{position:sticky;top:0;background:#edf4f6}
      th:first-child,td:first-child{white-space:nowrap}.status{min-width:160px}.detail{display:block;font-size:12px;max-width:270px;overflow-wrap:anywhere;color:#6b5252}a{color:#156c82}
      .passed{color:#067344}.failed,.uncertain{color:#a33425}details{margin-top:8px}summary{cursor:pointer}input{font:inherit;width:150px;padding:5px;border:1px solid #bad0d5;border-radius:4px;margin:0 6px}
      [hidden]{display:none!important}@media(max-width:560px){:host{right:8px;bottom:8px;width:calc(100vw - 16px)}.panel{padding:12px}.scroll{max-height:30vh}th,td{padding:6px 4px}.status{min-width:110px}}
    `, view);
    const panel = node('div', '', view); panel.className = 'panel';
    node('h2', `Problem50 + 未分类 · ${ANSWERS.length}题批量提交`, panel);
    const accountNode = node('p', '正在核对登录状态…', panel); accountNode.className = 'muted';
    const noticeNode = node('p', notice, panel); noticeNode.className = 'notice';
    noticeNode.setAttribute('role', 'status'); noticeNode.setAttribute('aria-live', 'polite');
    const progress = node('progress', '', panel); progress.max = ANSWERS.length; progress.value = 0;
    progress.setAttribute('aria-label', '已完成判题的题目数量');
    const summary = node('p', '', panel); summary.className = 'muted';
    const actions = node('div', '', panel); actions.className = 'actions';
    const button = (text, handler, primary = false) => {
      const element = node('button', text, actions); element.type = 'button';
      if (primary) element.className = 'primary';
      element.addEventListener('click', () => {
        Promise.resolve().then(handler).catch(error => { notice = message(error); render(); });
      });
      return element;
    };
    const startButton = button(`开始提交${ANSWERS.length}题`, () => start(), true);
    const pauseButton = button('暂停后续提交', () => pause());
    const continueButton = button('继续未完成项', () => start());
    const checkButton = button('重新预检', () => preflight());
    const exportButton = button('导出 JSON', () => exportResults());
    const foldButton = button('收起清单', () => { scroll.hidden = !scroll.hidden; foldButton.textContent = scroll.hidden ? '展开清单' : '收起清单'; });
    const scroll = node('div', '', panel); scroll.className = 'scroll'; scroll.tabIndex = 0;
    const table = node('table', '', scroll);
    const head = node('thead', '', table); const hr = node('tr', '', head);
    for (const title of ['题号', '题目', '状态', '任务']) node('th', title, hr).scope = 'col';
    const body = node('tbody', '', table);
    for (const answer of ANSWERS) {
      const row = node('tr', '', body);
      node('td', `Q${answer.q}`, row);
      const cell = node('td', '', row);
      const link = node('a', answer.name, cell); link.href = `/editor?id=${answer.id}`;
      link.target = '_blank'; link.rel = 'noopener';
      const status = node('td', '待预检', row); status.className = 'status';
      const detail = node('small', '', status); detail.className = 'detail';
      const task = node('td', '', row);
      rows.set(answer.q, { status, detail, task, link });
    }
    const recovery = node('details', '', panel); recovery.hidden = true;
    node('summary', '处理提交状态待确认的题目', recovery);
    node('p', '先打开“提交记录”核查。若该次已创建任务，填入任务 ID 后绑定；若确认没有创建任务，才将本题恢复为待提交。', recovery);
    const history = node('a', '打开提交记录', recovery); history.href = '/submissions'; history.target = '_blank'; history.rel = 'noopener';
    const recoveryLine = node('p', '', recovery);
    const recoveryLabel = node('label', '任务 ID', recoveryLine);
    const jobInput = node('input', '', recoveryLabel); jobInput.type = 'text'; jobInput.inputMode = 'numeric';
    const bind = node('button', '绑定任务', recoveryLine); bind.type = 'button';
    bind.addEventListener('click', () => { const item = uncertainEntry(); if (item) attachJob(item.q, jobInput.value.trim()).catch(showError); });
    const reset = node('button', '确认本次未创建任务', recoveryLine); reset.type = 'button';
    reset.addEventListener('click', () => { const item = uncertainEntry(); if (item) confirmNotSubmitted(item.q).catch(showError); });
    document.body.appendChild(host);
  
    function showError(error) { notice = message(error); render(); }
    function uncertainEntry() { return state?.entries.find(entry => UNCERTAIN.has(entry.status)); }
    function freshState() {
      return {
        schema: 1, version: VERSION, answerVersion: ANSWER_VERSION,
        accountId: account.id, accountName: account.nickname || String(account.id),
        createdAt: now(), updatedAt: now(), phase: 'ready', notice: '',
        entries: ANSWERS.map(a => ({ q: a.q, id: a.id, name: a.name, status: 'pending', jobId: null }))
      };
    }
    function loadState() {
      const raw = localStorage.getItem(key);
      if (!raw) return freshState();
      const saved = JSON.parse(raw);
      const legacy = saved.answerVersion === STORAGE_VERSION && Array.isArray(saved.entries) && saved.entries.length === LEGACY_COUNT;
      const expectedCount = legacy ? LEGACY_COUNT : ANSWERS.length;
      if (saved.schema !== 1 || (!legacy && saved.answerVersion !== ANSWER_VERSION) || String(saved.accountId) !== String(account.id)
        || !Array.isArray(saved.entries) || saved.entries.length !== expectedCount
        || saved.entries.some((e, i) => e.id !== ANSWERS[i].id || e.q !== ANSWERS[i].q
          || !['pending', 'submitting', 'uncertain', 'active', 'passed', 'failed'].includes(e.status)
          || (e.status === 'active' && !e.jobId))) {
        fail('保存的批次记录结构不匹配，已停止；请导出记录核查，脚本不会覆盖它。');
      }
      for (const entry of saved.entries) {
        if (entry.jobId && !/^\d+$/.test(String(entry.jobId))) fail('保存的任务 ID 无效，已停止。');
        if (entry.status === 'submitting') { entry.status = 'uncertain'; entry.error = '页面中断时尚未取得任务 ID，请核查提交记录。'; }
      }
      if (legacy) {
        // Extend only the validated legacy manifest. Preflight keeps storage intact;
        // start reloads under the account lock before saving the expanded record.
        saved.entries.push(...ANSWERS.slice(LEGACY_COUNT).map(a => ({ q: a.q, id: a.id, name: a.name, status: 'pending', jobId: null })));
        saved.answerVersion = ANSWER_VERSION; saved.version = VERSION;
        if (saved.phase === 'done') saved.phase = 'ready';
      }
      return saved;
    }
    function save() {
      state.updatedAt = now(); state.notice = notice;
      try { localStorage.setItem(key, JSON.stringify(state)); }
      catch (_) { fail('无法保存进度，队列已暂停。请先导出 JSON，检查浏览器存储空间后再继续。'); }
    }
    function otherVersionHasJob() {
      const accountPrefix = `${PREFIX}${account.id}:`;
      for (let i = 0; i < localStorage.length; i++) {
        const otherKey = localStorage.key(i);
        if (!otherKey?.startsWith(accountPrefix) || otherKey === key) continue;
        const saved = JSON.parse(localStorage.getItem(otherKey));
        if (saved?.entries?.some(e => e.status === 'active' || UNCERTAIN.has(e.status))) {
          fail('此账户的另一答案版本仍有未确认任务，请先用旧版本脚本处理，避免重复提交。');
        }
      }
    }
    async function timed(promise) {
      let timer;
      try {
        return await Promise.race([
          promise,
          new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('请求超过30秒，已暂停。')), REQUEST_TIMEOUT_MS); })
        ]);
      } finally { clearTimeout(timer); }
    }
    const get = path => timed(Promise.resolve().then(() => api.get(path)));
    // Judge snapshots change after completion; bypass any cached earlier response.
    async function getFresh(path) {
      const controller = new AbortController();
      try {
        return await timed((async () => {
          const response = await fetch(path, {
            credentials: 'same-origin', cache: 'no-store',
            headers: { Accept: 'application/json' }, signal: controller.signal
          });
          const text = await response.text();
          let payload = null;
          try { payload = text ? JSON.parse(text) : null; } catch (_) {}
          if (!response.ok) {
            const error = new Error(payload?.error || payload?.message || `请求失败（HTTP ${response.status}）`);
            error.status = response.status; throw error;
          }
          if (!payload) fail('服务器尚未返回有效的 JSON 数据。');
          return payload;
        })());
      } finally { controller.abort(); }
    }
    async function checkAccount() {
      const profile = await get('/api/profile');
      if (profile?.id === undefined || profile?.id === null || profile.is_banned) fail('请先登录可用的 FPGAOL 账户。');
      if (account && String(profile.id) !== String(account.id)) fail('登录账户已改变，请刷新页面后重新粘贴脚本。');
      return profile;
    }
    async function checkCapacity() {
      const capacity = await getFresh('/api/workflow-capacity');
      const pool = capacity?.toolchains?.verilator;
      if (!pool || typeof pool.available !== 'boolean') fail('平台未返回有效的 Verilator 容量，已停止新增提交。');
      const { free, busy, total } = pool;
      if (![free, busy, total].every(n => Number.isSafeInteger(n) && n >= 0) || free + busy !== total) fail('平台容量数据不完整，已停止新增提交。');
      if (!total || (!pool.available && !(free === 0 && busy === total))) fail('Verilator 评测后端暂不可用，已暂停。恢复后点击继续或重新预检。');
      capacitySnapshot = { free, busy, total }; render();
      return capacitySnapshot;
    }
    function sourcePorts(source, moduleName = 'top') {
      const clean = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
      if (!/^[A-Za-z_]\w*$/.test(moduleName)) fail('顶层模块名称无效。');
      const match = clean.match(new RegExp(String.raw`\bmodule\s+${moduleName}\s*(?:#\s*\([^)]*\)\s*)?\(([\s\S]*?)\)\s*;`));
      if (!match) fail(`内置答案缺少 ${moduleName} 接口。`);
      const ports = [];
      let direction = '', width = 1;
      for (let part of match[1].split(',')) {
        part = part.trim();
        const declaration = part.match(/^(input|output|inout)\b/);
        if (declaration) { direction = declaration[1]; width = 1; part = part.slice(declaration[0].length).trim(); }
        part = part.replace(/\b(wire|reg|signed|unsigned)\b/g, '').trim();
        const range = part.match(/^\[\s*(\d+)\s*:\s*(\d+)\s*\]/);
        if (range) { width = Math.abs(Number(range[1]) - Number(range[2])) + 1; part = part.slice(range[0].length).trim(); }
        if (!direction || !/^[A-Za-z_]\w*$/.test(part)) fail('内置答案接口无法解析。');
        ports.push({ name: part, direction, width });
      }
      return ports;
    }
    function validateChallenge(answer, challenge) {
      const moduleName = answer.moduleName || 'top';
      if (challenge?.id !== answer.id || challenge.prototype?.module_name !== moduleName) fail(`Q${answer.q} 的官方题目或顶层接口已变化。`);
      const p = challenge.prototype;
      if (!Array.isArray(p.inputs) || !Array.isArray(p.outputs)) fail(`Q${answer.q} 的官方端口格式异常。`);
      const expected = [...p.inputs.map(x => ({ ...x, direction: 'input' })), ...p.outputs.map(x => ({ ...x, direction: 'output' }))];
      if (p.include_clock && !expected.some(x => x.name === 'clk')) expected.push({ name: 'clk', direction: 'input', width: 1 });
      const actual = sourcePorts(answer.source, moduleName);
      if (actual.length !== expected.length || expected.some(e => !actual.some(a => a.name === e.name && a.direction === e.direction && a.width === Number(e.width)))) {
        fail(`Q${answer.q} 的官方端口与内置答案不匹配，已停止预检。`);
      }
      if (!Array.isArray(challenge.waveform_cases) || !challenge.waveform_cases.length
        || challenge.waveform_cases.some(c => !Array.isArray(c.steps) || !c.steps.length || typeof c.name !== 'string')) {
        fail(`Q${answer.q} 缺少完整官方测试用例，已停止预检。`);
      }
    }
    function manifest(challenge) { return challenge.waveform_cases.map(c => ({ name: c.name, steps: c.steps.length })); }
    function applyOfficial(payload) {
      if (!payload?.status_map || typeof payload.status_map !== 'object') fail('平台未返回官方通过状态，已暂停。');
      for (const e of state.entries) e.officialStatus = payload.status_map[e.id] || 'unseen';
    }
    function render() {
      const entries = state?.entries || [];
      const done = entries.filter(e => DONE.has(e.status)).length;
      const passed = entries.filter(e => e.status === 'passed').length;
      const failed = entries.filter(e => e.status === 'failed').length;
      const official = entries.filter(e => e.status === 'passed' && e.officialStatus === 'official_passed').length;
      accountNode.textContent = account ? `账户：${account.nickname || account.id} · Q3～Q56 · Verilator · 正式评测` : '正在核对登录状态…';
      noticeNode.textContent = notice;
      progress.value = done;
      const submitted = entries.filter(e => e.jobId).length;
      const active = entries.filter(e => e.status === 'active' || e.status === 'submitting').length;
      summary.textContent = `已提交 ${submitted}/${ANSWERS.length} · 评测中 ${active} · 完成 ${done}/${ANSWERS.length} · 本批通过 ${passed} · 未通过 ${failed} · 官方状态已确认 ${official}${capacitySnapshot ? ` · 平台容量 ${capacitySnapshot.total}` : ''}${preparing ? ` · 预检 ${readCount}/${ANSWERS.length}` : ''}`;
      startButton.disabled = Boolean(flight || preparing || !ready || entries.some(e => e.jobId || e.status !== 'pending'));
      pauseButton.disabled = !flight || pauseRequested || state?.phase === 'done';
      continueButton.disabled = Boolean(flight || preparing || !state || (state.phase === 'done' && done === ANSWERS.length));
      checkButton.disabled = Boolean(flight || preparing);
      exportButton.disabled = !state;
      for (const answer of ANSWERS) {
        const row = rows.get(answer.q); const entry = entries.find(e => e.q === answer.q);
        const labels = { pending: ready ? '待提交' : '待预检', submitting: '正在提交', uncertain: '提交状态待确认', active: '判题中', passed: '通过', failed: '未通过' };
        let label = entry ? labels[entry.status] : '待预检';
        if (entry?.status === 'pending' && entry.officialStatus === 'official_passed') label += '（此前已通过）';
        if (entry?.status === 'passed' && entry.officialStatus !== 'official_passed' && state.phase === 'done') label += '（官方列表暂未更新）';
        if (entry?.status === 'active' && entry.jobStatus) label = entry.jobStatus === 'completed' ? '读取判题结果' : `${label} · ${entry.jobStatus}`;
        row.status.textContent = label; row.status.className = `status ${entry?.status || ''}`;
        row.detail.textContent = entry?.error || '';
        row.status.appendChild(row.detail);
        row.link.textContent = entry?.name || answer.name;
        row.task.replaceChildren();
        if (entry?.jobId) { const a = node('a', `#${entry.jobId}`, row.task); a.href = `/job?id=${entry.jobId}`; a.target = '_blank'; a.rel = 'noopener'; }
      }
      recovery.hidden = !uncertainEntry();
      bind.disabled = reset.disabled = Boolean(flight);
    }
    function preflight() {
      if (flight) return Promise.resolve(false);
      if (preparing) return preparing;
      ready = false; readCount = 0;
      preparing = Promise.resolve().then(async () => {
        notice = '正在读取官方接口与测试用例，不会提交代码。'; render();
        account = await checkAccount(); key = `${PREFIX}${account.id}:${STORAGE_VERSION}`;
        otherVersionHasJob(); state = loadState();
        if (state.entries.every(e => DONE.has(e.status))) {
          state.phase = 'done'; ready = true; notice = completionNotice(); state.notice = notice; render();
          await verifyOfficial(false);
          notice = completionNotice(); state.notice = notice;
          return true;
        }
        if (!navigator.locks?.request) fail('此浏览器不支持队列锁，请在当前版本 Chrome 中运行。');
        // Test storage without creating a batch or storing any session credentials.
        const probe = `${key}:storage-probe`;
        localStorage.setItem(probe, 'ok'); localStorage.removeItem(probe);
        await checkCapacity();
        const list = await get('/api/challenges'); const items = list?.items || list;
        if (!Array.isArray(items)) fail('题目列表格式异常，已停止。');
        prepared.clear();
        for (const answer of ANSWERS) {
          if (!items.some(item => item.id === answer.id)) fail(`当前账户看不到 Q${answer.q}，已停止。`);
          const challenge = await get(`/api/challenges/${answer.id}`);
          validateChallenge(answer, challenge); prepared.set(answer.q, challenge);
          const entry = state.entries.find(e => e.q === answer.q); entry.name = challenge.name || answer.name;
          readCount++; render();
        }
        applyOfficial(await getFresh('/api/profile/challenge-status'));
        ready = true;
        const resumed = state.entries.some(e => e.status !== 'pending');
        notice = resumed ? '已读取保存进度。点击“继续未完成项”先查询已有任务，不会重提已完成项。' : `${ANSWERS.length}题预检通过。点击“开始提交${ANSWERS.length}题”后按平台容量并行评测，首次批次包含此前已通过的题。`;
        if (uncertainEntry()) notice = '发现提交状态待确认的题目，请先在下方核查并绑定任务，脚本不会自动重发。';
        return true;
      }).catch(error => { notice = `预检暂停：${message(error)}`; return false; })
        .finally(() => { preparing = null; render(); });
      render();
      return preparing;
    }
    async function withLock(action) {
      return navigator.locks.request(`${PREFIX}account:${account.id}`, { ifAvailable: true }, async lock => {
        if (!lock) fail('另一个页面正在处理此账户的批次，请在原页面继续。');
        otherVersionHasJob();
        state = loadState();
        ownsLock = true;
        try { return await action(); }
        catch (error) {
          notice = `队列暂停：${message(error)}`; state.phase = 'paused';
          try { save(); } catch (storageError) { notice += `\n${message(storageError)}`; }
          throw error;
        } finally { ownsLock = false; }
      });
    }
    function pause() {
      pauseRequested = true;
      notice = '已请求暂停：不再新增提交，所有已提交任务将继续查询至结束。'; render();
    }
    async function submit(answer, entry) {
      const challenge = await get(`/api/challenges/${answer.id}`);
      validateChallenge(answer, challenge); prepared.set(answer.q, challenge);
      if (pauseRequested) return false;
      entry.expectedCases = manifest(challenge);
      const submission = {
        verilog: answer.source, files: [{ name: 'user.v', content: answer.source }],
        toolchain: 'verilator', mode: 'judge', challenge_id: answer.id,
        prototype_json: JSON.stringify(challenge.prototype),
        waveform_cases_json: JSON.stringify(challenge.waveform_cases)
      };
      entry.status = 'submitting'; entry.submittedAt = now(); entry.error = ''; save(); render();
      const request = Promise.resolve().then(() => api.post('/api/job-submissions', submission));
      pendingPosts.set(entry.q, request);
      // A timed-out POST can still return a job ID. Retain it, but never resume the queue automatically.
      request.then(async reply => {
        if (!reply?.job_id || !/^\d+$/.test(String(reply.job_id))) return;
        if (entry.status !== 'uncertain' || entry.jobId) return;
        const bindLateReply = async () => {
          const current = state.entries.find(e => e.q === entry.q);
          if (current && UNCERTAIN.has(current.status) && !current.jobId) {
            current.jobId = String(reply.job_id); current.status = 'active'; current.error = '';
            notice = `Q${entry.q} 的延迟响应返回任务 #${reply.job_id}，已保存；不会重复提交。`; save(); render();
          }
        };
        try {
          // The running scheduler already owns the account lock and can drain this job.
          if (ownsLock) await bindLateReply();
          else await withLock(bindLateReply);
        } catch (_) { notice = `Q${entry.q} 的延迟响应返回任务 #${reply.job_id}，请核查并手动绑定此 ID。`; render(); }
      }, () => {}).finally(() => pendingPosts.delete(entry.q));
      try {
        const reply = await timed(request);
        if (!reply?.job_id || !/^\d+$/.test(String(reply.job_id))) fail('提交响应缺少有效任务 ID。');
        entry.jobId = String(reply.job_id); entry.status = 'active'; save(); render();
        return true;
      } catch (error) {
        if (entry.jobId) { entry.status = 'active'; }
        else if (error?.status >= 400 && error.status < 500) { entry.status = 'pending'; }
        else { entry.status = 'uncertain'; }
        entry.error = message(error); save();
        throw new Error(entry.status === 'uncertain' ? `Q${entry.q} 提交状态待确认，已暂停；请核查提交记录，勿直接重发。` : `Q${entry.q} 提交暂停：${message(error)}`);
      }
    }
    function checkJob(entry, job) {
      if (String(job?.job_id) !== String(entry.jobId) || job.challenge_id !== entry.id || job.mode !== 'judge') {
        fail(`Q${entry.q} 的任务与本次题目不匹配，已暂停。`);
      }
    }
    function judge(entry, result) {
      const expected = entry.expectedCases;
      if (!Array.isArray(expected) || !expected.length) fail(`Q${entry.q} 缺少保存的用例清单，无法确认结果。`);
      if (result?.format_version !== 2 || !Array.isArray(result.cases)) return false;
      const cases = result.cases;
      if (cases.length !== expected.length) return false;
      // Match the full multiset: server ordering and numeric JSON types may differ.
      const remaining = new Map();
      for (const item of expected) {
        const steps = Number(item.steps);
        if (typeof item.name !== 'string' || !Number.isSafeInteger(steps) || steps <= 0) fail(`Q${entry.q} 保存的用例清单无效。`);
        const identity = JSON.stringify([item.name, steps]);
        remaining.set(identity, (remaining.get(identity) || 0) + 1);
      }
      for (const item of cases) {
        const steps = Number(item?.step_count);
        if (typeof item?.name !== 'string' || !Number.isSafeInteger(steps) || steps <= 0) return false;
        const identity = JSON.stringify([item.name, steps]);
        const count = remaining.get(identity) || 0;
        if (!count) return false;
        remaining.set(identity, count - 1);
      }
      const verdict = String(result.verdict || '').toLowerCase();
      const goodVerdict = verdict === 'pass' || verdict === 'passed';
      const badVerdict = verdict === 'fail' || verdict === 'failed';
      const goodCases = cases.every(c => c.passed === true && (!c.failed_steps || (Array.isArray(c.failed_steps) && c.failed_steps.length === 0)));
      const badCases = cases.some(c => c.passed === false || (Array.isArray(c.failed_steps) && c.failed_steps.length > 0));
      if ((!goodVerdict && !badVerdict) || (goodVerdict && !goodCases) || (badVerdict && !badCases)) return false;
      entry.verdict = result.verdict;
      entry.caseSummary = cases.map(c => ({ name: c.name, passed: c.passed, stepCount: Number(c.step_count), failedSteps: c.failed_steps || [] }));
      entry.status = goodVerdict && goodCases && !result.error ? 'passed' : 'failed';
      entry.error = entry.status === 'passed' ? '' : String(result.error || '用例未全部通过，点击任务链接查看详情。');
      return true;
    }
    async function waitForJob(entry) {
      const deadline = Date.now() + JOB_TIMEOUT_MS;
      let resultsStartedAt = null;
      while (true) {
        if (Date.now() >= deadline) fail(`Q${entry.q} 已等待10分钟，队列暂停；任务 ID 已保存，继续时先查询该任务。`);
        const job = await getFresh(`/api/jobs/${entry.jobId}`); checkJob(entry, job);
        entry.jobStatus = job.status; render();
        if (ACTIVE.has(job.status)) { await sleep(POLL_MS); continue; }
        if (job.status === 'failed' || job.status === 'cancelled') {
          entry.status = 'failed'; entry.error = String(job.error || '任务失败或取消，点击任务链接查看构建日志。');
        } else if (job.status === 'completed') {
          if (resultsStartedAt === null) resultsStartedAt = Date.now();
          if (!judge(entry, await getFresh(`/api/jobs/${entry.jobId}/results`))) {
            if (Date.now() - resultsStartedAt >= RESULT_TIMEOUT_MS) fail(`Q${entry.q} 判题已结束，但30秒内仍未读到完整一致的结果。任务 #${entry.jobId} 已保存，不会重新提交。`);
            notice = `Q${entry.q} 判题已结束，正在读取完整结果；将自动重试，无需点击继续。`; render();
            await sleep(RESULT_POLL_MS); continue;
          }
        } else fail(`Q${entry.q} 返回未知任务状态 ${job.status}，已暂停。`);
        entry.finishedAt = now();
        notice = pauseRequested ? '已停止新增提交，正在收尾已提交任务。' : `Q${entry.q} ${entry.status === 'passed' ? '已通过' : '未通过'}，继续并行评测。`;
        save(); render(); return;
      }
    }
    async function verifyOfficial(persist = true) {
      try {
        await checkAccount();
        applyOfficial(await getFresh('/api/profile/challenge-status'));
        state.officialRefreshError = '';
      } catch (error) {
        state.officialRefreshError = message(error);
        return false;
      }
      if (persist) save();
      render(); return true;
    }
    function completionNotice() {
      const passed = state.entries.filter(e => e.status === 'passed').length;
      const unconfirmed = state.entries.filter(e => e.status === 'passed' && e.officialStatus !== 'official_passed').length;
      const outcome = passed === ANSWERS.length ? `${ANSWERS.length}题已全部通过，本批次已完成。` : `本批次已结束：通过 ${passed}/${ANSWERS.length}，未通过 ${ANSWERS.length - passed}。`;
      if (state.officialRefreshError) return `${outcome} 判题结果已保存，官方列表暂未刷新。`;
      return outcome + (unconfirmed ? ` 平台列表暂未反映其中 ${unconfirmed} 题，判题结果已记录，无需等待该列表。` : '通过题目的官方状态已核对。');
    }
    async function runQueue() {
      state.phase = 'running'; notice = '队列已启动，将按平台空闲容量提交并并行评测。'; save(); render();
      const running = new Map();
      const monitored = new Set();
      let firstError = '';
      let capacityWaitStartedAt = null;
      const stopNewSubmissions = error => {
        if (!firstError) firstError = message(error);
        pauseRequested = true;
        notice = `已停止新增提交：${firstError} 正在收尾已提交任务。`; render();
      };
      const monitorKnownJobs = () => {
        for (const entry of state.entries) {
          if (!entry.jobId || DONE.has(entry.status) || monitored.has(entry.q)) continue;
          monitored.add(entry.q); entry.status = 'active';
          const task = waitForJob(entry).catch(error => {
            entry.error = message(error); stopNewSubmissions(error);
            try { save(); } catch (storageError) { stopNewSubmissions(storageError); }
          }).finally(() => running.delete(entry.q));
          running.set(entry.q, task);
        }
      };
      const nextPending = () => state.entries.find(e => e.status === 'pending' && !e.jobId);
      // Resume every known task before considering any new submission.
      monitorKnownJobs();
      const uncertain = uncertainEntry();
      if (uncertain) stopNewSubmissions(`Q${uncertain.q} 的提交状态待确认，请先处理下方恢复选项。`);
      while (true) {
        monitorKnownJobs();
        if (!pauseRequested && nextPending()) {
          try {
            await checkAccount();
            const pool = await checkCapacity();
            // A refreshed free count is a per-round budget. Local in-flight tasks
            // also reserve slots, including jobs not yet reflected by the server.
            const budget = Math.min(pool.free, Math.max(0, pool.total - running.size));
            if (budget > 0) capacityWaitStartedAt = null;
            else if (!running.size) {
              if (capacityWaitStartedAt === null) capacityWaitStartedAt = Date.now();
              if (Date.now() - capacityWaitStartedAt >= JOB_TIMEOUT_MS) fail('已等待平台空闲容量10分钟，进度已保存，稍后可继续。');
              notice = '平台工作位暂时已满，正在自动等待空闲容量。'; render();
            }
            for (let slot = 0; slot < budget && !pauseRequested; slot++) {
              const entry = nextPending();
              if (!entry || running.size >= pool.total) break;
              const answer = ANSWERS.find(a => a.q === entry.q);
              // Only the POST requests are serialized; judge tasks run together.
              if (!await submit(answer, entry)) break;
              monitorKnownJobs();
            }
          } catch (error) { stopNewSubmissions(error); }
        }
        // A late POST response may have supplied an ID while another job ran.
        monitorKnownJobs();
        if (!running.size && (pauseRequested || !nextPending())) break;
        // Wake promptly when a slot finishes, otherwise refresh shared capacity.
        await Promise.race([sleep(POLL_MS), ...running.values()]);
      }
      const allDone = state.entries.every(e => DONE.has(e.status));
      state.phase = allDone ? 'done' : 'paused';
      notice = allDone ? completionNotice() : firstError ? `队列暂停：${firstError}` : '已暂停，进度已保存；点击“继续未完成项”恢复。';
      save(); render();
      await verifyOfficial();
      notice = allDone ? completionNotice() : notice;
      save(); render();
    }
    function start() {
      if (flight) return flight;
      pauseRequested = false;
      // Set the guard before the first await, so repeated clicks cannot create two queues.
      flight = Promise.resolve().then(async () => {
        if (preparing) await preparing;
        if (!ready && !await preflightForStart()) return;
        await checkAccount();
        await withLock(runQueue);
      }).catch(error => {
        notice = `队列暂停：${message(error)}`;
      }).finally(() => { flight = null; render(); });
      render(); return flight;
    }
    // preflight() refuses to run during a queue; this helper temporarily releases only
    // the local guard while calling it synchronously, then restores the same promise.
    async function preflightForStart() {
      const current = flight; flight = null;
      const checking = preflight(); flight = current;
      return checking;
    }
    async function attachJob(q, jobId) {
      if (flight || preparing || !state) fail('请先暂停队列并等待预检完成。');
      if (!/^\d+$/.test(String(jobId))) fail('请输入任务链接中的数字 ID。');
      await checkAccount();
      await withLock(async () => {
        const entry = state.entries.find(e => e.q === Number(q));
        if (!entry || !UNCERTAIN.has(entry.status)) fail('该题不处于待确认状态。');
        const job = await get(`/api/jobs/${jobId}`);
        checkJob({ ...entry, jobId: String(jobId) }, job);
        if (!entry.expectedCases) fail('该记录没有原提交用例，不能安全绑定。');
        entry.jobId = String(jobId); entry.status = 'active'; entry.error = '';
        notice = `Q${q} 已绑定任务 #${jobId}，点击继续查询结果。`; save(); render();
      });
    }
    async function confirmNotSubmitted(q) {
      if (flight || preparing || !state) fail('请先暂停队列并等待预检完成。');
      if (pendingPosts.has(Number(q))) fail('该提交请求尚未结束，请等待响应；不要提前重发。');
      if (!window.confirm(`仅在提交记录中确认 Q${q} 本次没有产生任务后继续。确认恢复为待提交？`)) return;
      await checkAccount();
      await withLock(async () => {
        const entry = state.entries.find(e => e.q === Number(q));
        if (!entry || !UNCERTAIN.has(entry.status) || entry.jobId) fail('当前题目状态已变化，请重新核查。');
        entry.status = 'pending'; entry.error = ''; entry.submittedAt = null;
        notice = `Q${q} 已按你的确认恢复为待提交；点击继续。`; save(); render();
      });
    }
    function exportResults() {
      if (!state) fail('尚未读取到批次记录。');
      const payload = { ...clone(state), exportedAt: now() };
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }));
      const link = node('a'); link.href = url; link.download = `fpgaol-${ANSWERS.length}-${state.accountId}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      return payload;
    }
    window.FPGAOLBatch = {
      marker: PREFIX, version: VERSION, answerVersion: ANSWER_VERSION, ready: null,
      start, pause, preflight, attachJob, confirmNotSubmitted, exportResults,
      show: () => { host.hidden = false; host.scrollIntoView({ block: 'nearest' }); },
      getStatus: () => state ? { ...clone(state), preflightReady: ready, running: Boolean(flight) } : null
    };
    window.FPGAOLBatch.ready = preflight();
    render();
    console.info(`FPGAOL ${ANSWERS.length}题面板已加载。预检不提交；请核对面板后点击开始。`);
  }
})();
