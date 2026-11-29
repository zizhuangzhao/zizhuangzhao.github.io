#!/usr/bin/env python3
"""Generate the one-page Chinese service proposal for the robotics explainer."""

from pathlib import Path

from reportlab.graphics.barcode.qrencoder import QRErrorCorrectLevel, QRCode
from reportlab.lib.colors import CMYKColor, HexColor
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "assets" / "documents" / "robotics-explainer-service-proposal.pdf"
FONT_DIR = ROOT / "outputs" / "zizhuang-business-card" / "fonts"
SITE = "https://zizhuangzhao.github.io/resources/robotics-explainer/"

PAGE_W, PAGE_H = 210 * mm, 297 * mm
MARGIN = 15 * mm
INK = HexColor("#1d2429")
BODY = HexColor("#3e474d")
MUTED = HexColor("#737c82")
LINE = HexColor("#ddd5c6")
PAPER = HexColor("#fbf8f2")
TINT = HexColor("#eef4f0")
ACCENT = HexColor("#166b57")
WARM = HexColor("#c26a1b")
WHITE = HexColor("#ffffff")
BLACK = CMYKColor(0, 0, 0, 1)


def register_fonts() -> None:
    required = ["NotoSansSC-Regular.ttf", "NotoSansSC-Medium.ttf"]
    missing = [name for name in required if not (FONT_DIR / name).is_file()]
    if missing:
        raise SystemExit(f"Missing fonts in {FONT_DIR}: {', '.join(missing)}")
    pdfmetrics.registerFont(TTFont("Noto", FONT_DIR / "NotoSansSC-Regular.ttf"))
    pdfmetrics.registerFont(TTFont("Noto-Medium", FONT_DIR / "NotoSansSC-Medium.ttf"))
    if (FONT_DIR / "Inter-SemiBold.ttf").is_file():
        pdfmetrics.registerFont(TTFont("Inter-Bold", FONT_DIR / "Inter-SemiBold.ttf"))
    else:
        pdfmetrics.registerFont(TTFont("Inter-Bold", FONT_DIR / "NotoSansSC-Medium.ttf"))
    songti = Path("/System/Library/Fonts/Supplemental/Songti.ttc")
    if songti.is_file():
        pdfmetrics.registerFont(TTFont("Songti-Bold", songti, subfontIndex=1))
    else:
        pdfmetrics.registerFont(TTFont("Songti-Bold", FONT_DIR / "NotoSansSC-Medium.ttf"))


def text(pdf, x, y, label, font, size, color=BODY, align="left", tracking=0):
    if tracking:
        obj = pdf.beginText(x, y)
        obj.setFont(font, size)
        obj.setFillColor(color)
        obj.setCharSpace(tracking)
        obj.textOut(label)
        obj.setCharSpace(0)
        pdf.drawText(obj)
        return
    pdf.setFillColor(color)
    pdf.setFont(font, size)
    draw = {"left": pdf.drawString, "center": pdf.drawCentredString, "right": pdf.drawRightString}[align]
    draw(x, y, label)


def wrap(label, font, size, width):
    lines, line = [], ""
    for char in label:
        trial = line + char
        if pdfmetrics.stringWidth(trial, font, size) <= width:
            line = trial
            continue
        if " " in line and char.isascii():
            cut = line.rfind(" ")
            lines.append(line[:cut])
            line = line[cut + 1:] + char
        else:
            lines.append(line)
            line = char
    if line:
        lines.append(line)
    return lines


def paragraph(pdf, x, y, label, font, size, leading, width, color=BODY):
    for line in wrap(label, font, size, width):
        text(pdf, x, y, line, font, size, color)
        y -= leading
    return y


def section(pdf, x, y, overline, title):
    text(pdf, x, y, overline, "Inter-Bold", 6.6, WARM, tracking=1.2)
    text(pdf, x, y - 6 * mm, title, "Noto-Medium", 13, INK)


def card(pdf, x, y, w, h, meta, title, desc, bullets):
    pdf.setFillColor(PAPER)
    pdf.setStrokeColor(LINE)
    pdf.setLineWidth(0.6)
    pdf.roundRect(x, y - h, w, h, 3 * mm, stroke=1, fill=1)
    text(pdf, x + 4 * mm, y - 8 * mm, meta, "Noto-Medium", 6.8, WARM, tracking=0.4)
    text(pdf, x + 4 * mm, y - 15 * mm, title, "Noto-Medium", 11.2, INK)
    paragraph(pdf, x + 4 * mm, y - 21 * mm, desc, "Noto", 7.2, 3.4 * mm, w - 8 * mm, MUTED)
    bullet_y = y - h + 13 * mm
    for item in bullets:
        pdf.setFillColor(ACCENT)
        pdf.circle(x + 4.5 * mm, bullet_y + 0.8 * mm, 0.55 * mm, stroke=0, fill=1)
        text(pdf, x + 7 * mm, bullet_y, item, "Noto", 7.0, BODY)
        bullet_y -= 4.4 * mm


def draw_qr(pdf, x, y, size):
    qr = QRCode(5, QRErrorCorrectLevel.M)
    qr.addData(SITE)
    qr.make()
    modules = qr.modules
    unit = size / len(modules)
    path = pdf.beginPath()
    for row, values in enumerate(modules):
        for col, dark in enumerate(values):
            if dark:
                path.rect(x + col * unit, y + (len(modules) - row - 1) * unit, unit, unit)
    pdf.setFillColor(BLACK)
    pdf.drawPath(path, fill=1, stroke=0)


def build():
    register_fonts()
    pdf = canvas.Canvas(str(OUTPUT), pagesize=(PAGE_W, PAGE_H), pageCompression=1)
    pdf.setTitle("机器人是怎么学会动手的 · 一页式服务方案")
    pdf.setAuthor("创享艺苑 · 赵子状")
    pdf.setSubject("具身智能科普讲座、工作坊与系列课程服务方案")

    pdf.setFillColor(PAPER)
    pdf.rect(0, 0, PAGE_W, PAGE_H, fill=1, stroke=0)
    pdf.setFillColor(TINT)
    pdf.rect(0, 218 * mm, PAGE_W, PAGE_H - 218 * mm, fill=1, stroke=0)
    pdf.setFillColor(ACCENT)
    pdf.rect(0, PAGE_H - 3 * mm, PAGE_W, 3 * mm, fill=1, stroke=0)
    pdf.setFillColor(WARM)
    pdf.rect(0, PAGE_H - 3 * mm, 52 * mm, 3 * mm, fill=1, stroke=0)

    text(pdf, MARGIN, 285 * mm, "创享艺苑", "Noto-Medium", 9.5, ACCENT)
    text(pdf, MARGIN + 19 * mm, 285 * mm, "CHUANGXIANG YIYUAN", "Inter-Bold", 6.4, MUTED, tracking=1.1)
    text(pdf, PAGE_W - MARGIN, 285 * mm, "具身智能科普 · 服务方案 2026", "Noto", 7.4, MUTED, "right")

    text(pdf, MARGIN, 266 * mm, "机器人是怎么学会动手的", "Songti-Bold", 23, INK)
    text(pdf, MARGIN, 257 * mm, "一页式服务方案｜讲座 · 工作坊 · 系列课程", "Noto-Medium", 10.2, ACCENT)
    paragraph(
        pdf, MARGIN, 247 * mm,
        "用三个互动小实验，讲清机器人如何从示教中学习、VLA 如何把看到和听到变成动作，以及为什么真机评测比演示视频更重要。同一套核心内容，可按学校、社区、场馆与教师培训的场景重新组织。",
        "Noto", 8.3, 4.4 * mm, 176 * mm, BODY,
    )

    chips = ["学校", "社区", "场馆", "教师培训", "研学机构"]
    chip_x = MARGIN
    for label in chips:
        width = pdfmetrics.stringWidth(label, "Noto", 7.2) + 7 * mm
        pdf.setFillColor(WHITE)
        pdf.setStrokeColor(LINE)
        pdf.setLineWidth(0.5)
        pdf.roundRect(chip_x, 228 * mm, width, 6.4 * mm, 3.2 * mm, stroke=1, fill=1)
        text(pdf, chip_x + width / 2, 230.1 * mm, label, "Noto", 7.2, MUTED, "center")
        chip_x += width + 2.4 * mm

    section(pdf, MARGIN, 209 * mm, "01 · FORMATS", "三种交付形态")
    card(
        pdf, MARGIN, 199 * mm, 56 * mm, 44 * mm,
        "讲座 · 60 分钟", "科普讲座",
        "适合公开日、班级与社区活动，含现场演示和问答。",
        ["定制讲稿与演示脚本", "现场互动与问答", "可带走的知识清单"],
    )
    card(
        pdf, MARGIN + 62 * mm, 199 * mm, 56 * mm, 44 * mm,
        "工作坊 · 90–120 分钟", "互动工作坊",
        "把页面里的三个小实验变成分组任务，现场完成并点评。",
        ["主持手册与学生任务单", "分组实验与展示", "材料与场地清单"],
    )
    card(
        pdf, MARGIN + 124 * mm, 199 * mm, 56 * mm, 44 * mm,
        "系列课 · 4–6 次", "系列课程",
        "按年龄与基础分层，从感知、动作到评测逐步推进。",
        ["课程大纲与逐次教案", "评估题与结课任务", "结课复盘报告"],
    )

    section(pdf, MARGIN, 143 * mm, "02 · CONTENT", "内容模块")
    modules = [
        ("机器人难在哪", "感知、决策、执行三层难点"),
        ("VLA 是什么", "视觉—语言—动作如何接在一起"),
        ("动作分块", "连贯性与反应速度的取舍"),
        ("真机评测", "成功率、泛化、恢复与安全"),
    ]
    module_y = 128 * mm
    for index, (title, desc) in enumerate(modules, start=1):
        text(pdf, MARGIN, module_y, f"0{index}", "Inter-Bold", 7.4, WARM)
        text(pdf, MARGIN + 9 * mm, module_y, title, "Noto-Medium", 8.4, INK)
        text(pdf, MARGIN + 40 * mm, module_y, desc, "Noto", 7.6, MUTED)
        module_y -= 7.8 * mm

    section(pdf, 112 * mm, 143 * mm, "03 · PROCESS", "落地流程")
    steps = [
        ("需求沟通", "听众、场地、目标"),
        ("内容定制", "案例与难度调整"),
        ("试讲联调", "设备与流程彩排"),
        ("现场交付", "讲授、互动与答疑"),
        ("效果复盘", "记录、反馈与改进"),
    ]
    step_y = 129 * mm
    for index, (title, desc) in enumerate(steps, start=1):
        pdf.setFillColor(ACCENT)
        pdf.circle(115.5 * mm, step_y + 1.2 * mm, 2.6 * mm, stroke=0, fill=1)
        text(pdf, 115.5 * mm, step_y, str(index), "Inter-Bold", 7, WHITE, "center")
        text(pdf, 121 * mm, step_y + 2.4 * mm, title, "Noto-Medium", 8.2, INK)
        text(pdf, 121 * mm, step_y - 2.2 * mm, desc, "Noto", 6.8, MUTED)
        if index < len(steps):
            pdf.setStrokeColor(LINE)
            pdf.setLineWidth(0.8)
            pdf.line(115.5 * mm, step_y - 4.2 * mm, 115.5 * mm, step_y - 7.2 * mm)
        step_y -= 8.4 * mm

    section(pdf, MARGIN, 96 * mm, "04 · IMPACT", "效果怎么衡量")
    metrics = [
        ("参与与完成", "到场人数、完成率与任务完成度。"),
        ("理解提升", "前后测 3–5 题，对比正确率变化。"),
        ("互动质量", "提问数量、类型与参与情况。"),
        ("后续意向", "教师反馈与继续课程意愿。"),
    ]
    box_w = 43.5 * mm
    for index, (title, desc) in enumerate(metrics):
        x = MARGIN + index * (box_w + 3 * mm)
        pdf.setFillColor(WHITE)
        pdf.setStrokeColor(LINE)
        pdf.roundRect(x, 73 * mm, box_w, 13 * mm, 2.5 * mm, stroke=1, fill=1)
        text(pdf, x + 3 * mm, 81.6 * mm, title, "Noto-Medium", 8.2, INK)
        for line_index, line in enumerate(wrap(desc, "Noto", 6.6, box_w - 6 * mm)[:2]):
            text(pdf, x + 3 * mm, 77.6 * mm - line_index * 2.9 * mm, line, "Noto", 6.6, MUTED)

    pdf.setFillColor(ACCENT)
    pdf.roundRect(MARGIN, 48 * mm, PAGE_W - 2 * MARGIN, 22 * mm, 3 * mm, stroke=0, fill=1)
    text(pdf, MARGIN + 7 * mm, 66 * mm, "首期开放 3 场试点", "Noto-Medium", 12.5, WHITE)
    text(pdf, MARGIN + 7 * mm, 60 * mm, "优先学校、社区与场馆｜20 分钟需求沟通｜单场或系列均可", "Noto", 7.8, WHITE)
    text(pdf, MARGIN + 7 * mm, 56 * mm, "先给内容方案与报价，确认后再排期；试点效果按实际记录复盘。", "Noto", 7.2, HexColor("#d8ede6"))
    text(pdf, PAGE_W - MARGIN - 7 * mm, 66 * mm, "预约 / 咨询", "Noto-Medium", 8.4, WHITE, "right")
    text(pdf, PAGE_W - MARGIN - 7 * mm, 60.5 * mm, "zizhuang.zhao@spirit-ai.com", "Inter-Bold", 7.8, WHITE, "right")
    text(pdf, PAGE_W - MARGIN - 7 * mm, 56 * mm, "zizhuangzhao.github.io/resources/robotics-explainer/", "Inter-Bold", 6.4, HexColor("#d8ede6"), "right")

    draw_qr(pdf, MARGIN, 16 * mm, 22 * mm)
    text(pdf, MARGIN + 27 * mm, 33 * mm, "扫码阅读互动科普页", "Noto-Medium", 8.2, INK)
    text(pdf, MARGIN + 27 * mm, 28 * mm, "机器人是怎么学会动手的 · 具身智能科普 01", "Noto", 7.2, MUTED)
    text(pdf, MARGIN + 27 * mm, 23 * mm, "内含三个互动实验：指令到动作、动作分块、评测小测", "Noto", 7.2, MUTED)

    text(
        pdf, PAGE_W - MARGIN, 25 * mm,
        "说明：本方案为服务说明，具体内容、报价与时间以双方确认的方案为准；",
        "Noto", 6.6, MUTED, "right",
    )
    text(
        pdf, PAGE_W - MARGIN, 21 * mm,
        "页面与动画为科普示意，不构成产品能力承诺。",
        "Noto", 6.6, MUTED, "right",
    )

    pdf.showPage()
    pdf.save()
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    build()
