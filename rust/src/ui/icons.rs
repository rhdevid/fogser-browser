use eframe::egui::{
    self, pos2, vec2, Align, Align2, Color32, CornerRadius, CursorIcon, FontId, Frame, Layout,
    Margin, Pos2, Rect, Response, RichText, Sense, Shape, Stroke, StrokeKind, TextureHandle, Vec2,
};

use crate::fonts;
use crate::theme::Palette;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Icon {
    ArrowLeft,
    ArrowRight,
    Reload,
    Home,
    Lock,
    Search,
    Star,
    StarFilled,
    Puzzle,
    Download,
    Bookmark,
    Clock,
    Settings,
    Help,
    Plus,
    Close,
    Tab,
    Globe,
    ShieldCheck,
    Trash,
    Folder,
    Image,
    Video,
    News,
    MapPin,
    Code,
    ExternalLink,
    User,
    Info,
    Sliders,
    Cpu,
    Check,
    Sparkles,
    Key,
    LayoutGrid,
    Columns,
    Share,
}

/// Evaluates a cubic Bezier curve at parameter `t` in `[0.0, 1.0]`.
fn cubic_bezier(p0: Pos2, p1: Pos2, p2: Pos2, p3: Pos2, t: f32) -> Pos2 {
    let mt = 1.0 - t;
    let mt2 = mt * mt;
    let mt3 = mt2 * mt;
    let t2 = t * t;
    let t3 = t2 * t;
    pos2(
        mt3 * p0.x + 3.0 * mt2 * t * p1.x + 3.0 * mt * t2 * p2.x + t3 * p3.x,
        mt3 * p0.y + 3.0 * mt2 * t * p1.y + 3.0 * mt * t2 * p2.y + t3 * p3.y,
    )
}

fn push_cubic(pts: &mut Vec<Pos2>, p0: Pos2, p1: Pos2, p2: Pos2, p3: Pos2, steps: usize) {
    for i in 1..=steps {
        pts.push(cubic_bezier(p0, p1, p2, p3, i as f32 / steps as f32));
    }
}

/// Maps normalized coordinates in a `0..=100` design grid into `rect`.
fn map_pt(rect: Rect, x: f32, y: f32) -> Pos2 {
    pos2(
        rect.left() + (x / 100.0) * rect.width(),
        rect.top() + (y / 100.0) * rect.height(),
    )
}

/// Draws the official geometric Fogser double-bar "F" mark with crisp vector outlines.
pub fn draw_fogser_logo(painter: &egui::Painter, rect: Rect, color: Color32) {
    let stroke_w = (rect.width().min(rect.height()) * 0.082).clamp(1.3, 3.8);
    let stroke = Stroke::new(stroke_w, color);

    // Upper sweeping wing bar
    let mut upper = vec![map_pt(rect, 18.0, 42.0)];
    push_cubic(
        &mut upper,
        map_pt(rect, 18.0, 42.0),
        map_pt(rect, 21.0, 20.0),
        map_pt(rect, 38.0, 14.0),
        map_pt(rect, 62.0, 14.0),
        10,
    );
    upper.push(map_pt(rect, 88.0, 14.0));
    upper.push(map_pt(rect, 88.0, 32.0));
    push_cubic(
        &mut upper,
        map_pt(rect, 88.0, 32.0),
        map_pt(rect, 88.0, 36.0),
        map_pt(rect, 85.0, 37.5),
        map_pt(rect, 80.0, 37.5),
        4,
    );
    push_cubic(
        &mut upper,
        map_pt(rect, 80.0, 37.5),
        map_pt(rect, 54.0, 37.5),
        map_pt(rect, 38.0, 38.0),
        map_pt(rect, 25.0, 46.0),
        10,
    );
    painter.add(Shape::line(upper, stroke));

    // Lower sweeping bar + descending stem
    let mut lower = vec![map_pt(rect, 16.0, 86.0)];
    push_cubic(
        &mut lower,
        map_pt(rect, 16.0, 86.0),
        map_pt(rect, 18.0, 56.0),
        map_pt(rect, 31.0, 46.0),
        map_pt(rect, 54.0, 46.0),
        10,
    );
    lower.push(map_pt(rect, 74.0, 46.0));
    lower.push(map_pt(rect, 74.0, 62.5));
    push_cubic(
        &mut lower,
        map_pt(rect, 74.0, 62.5),
        map_pt(rect, 74.0, 65.5),
        map_pt(rect, 71.0, 66.5),
        map_pt(rect, 66.0, 66.5),
        4,
    );
    lower.push(map_pt(rect, 49.0, 66.5));
    push_cubic(
        &mut lower,
        map_pt(rect, 49.0, 66.5),
        map_pt(rect, 37.0, 66.5),
        map_pt(rect, 35.0, 74.0),
        map_pt(rect, 35.0, 86.0),
        8,
    );
    lower.push(map_pt(rect, 16.0, 86.0));
    painter.add(Shape::line(lower, stroke));

    // Inner crease line inside the lower curve
    let mut inner = vec![map_pt(rect, 19.0, 75.0)];
    push_cubic(
        &mut inner,
        map_pt(rect, 19.0, 75.0),
        map_pt(rect, 25.0, 64.5),
        map_pt(rect, 36.0, 64.0),
        map_pt(rect, 52.0, 64.5),
        8,
    );
    painter.add(Shape::line(inner, Stroke::new((stroke_w * 0.8).max(1.1), color)));
}

/// Renders the real official Fogser PNG logo mark tinted to `color`, falling
/// back to vector outlines if the embedded texture is unavailable.
pub fn draw_logo_mark(
    painter: &egui::Painter,
    rect: Rect,
    color: Color32,
    tex: Option<&TextureHandle>,
) {
    if let Some(handle) = tex {
        let uv = Rect::from_min_max(pos2(0.0, 0.0), pos2(1.0, 1.0));
        painter.image(handle.id(), rect, uv, color);
    } else {
        draw_fogser_logo(painter, rect, color);
    }
}

/// Allocates and renders the Fogser mark widget.
#[allow(dead_code)]
pub fn fogser_logo(ui: &mut egui::Ui, size: f32, color: Color32) -> Response {
    let (rect, resp) = ui.allocate_exact_size(Vec2::splat(size), Sense::click());
    if ui.is_rect_visible(rect) {
        draw_fogser_logo(ui.painter(), rect, color);
    }
    resp
}

/// Renders a crisp monochrome vector line icon inside `rect`.
pub fn draw_icon(painter: &egui::Painter, rect: Rect, icon: Icon, color: Color32) {
    let r = rect.shrink(rect.width().min(rect.height()) * 0.14);
    let c = r.center();
    let w = r.width();
    let h = r.height();
    let sw = (w.min(h) * 0.115).clamp(1.25, 1.85);
    let s = Stroke::new(sw, color);

    let pt = |x: f32, y: f32| pos2(r.left() + x * w, r.top() + y * h);

    match icon {
        Icon::ArrowLeft => {
            painter.line_segment([pt(0.84, 0.5), pt(0.18, 0.5)], s);
            painter.add(Shape::line(
                vec![pt(0.48, 0.2), pt(0.16, 0.5), pt(0.48, 0.8)],
                s,
            ));
        }
        Icon::ArrowRight => {
            painter.line_segment([pt(0.16, 0.5), pt(0.82, 0.5)], s);
            painter.add(Shape::line(
                vec![pt(0.52, 0.2), pt(0.84, 0.5), pt(0.52, 0.8)],
                s,
            ));
        }
        Icon::Reload => {
            let rad = w.min(h) * 0.38;
            let mut arc = Vec::with_capacity(18);
            let start = -0.35f32;
            let end = std::f32::consts::TAU - 1.1;
            for i in 0..=16 {
                let a = start + (end - start) * (i as f32 / 16.0);
                arc.push(pos2(c.x + a.cos() * rad, c.y + a.sin() * rad));
            }
            painter.add(Shape::line(arc, s));
            let tip = pos2(c.x + start.cos() * rad, c.y + start.sin() * rad);
            painter.add(Shape::line(
                vec![
                    pos2(tip.x - rad * 0.08, tip.y - rad * 0.42),
                    tip,
                    pos2(tip.x - rad * 0.42, tip.y + rad * 0.02),
                ],
                s,
            ));
        }
        Icon::Home => {
            painter.add(Shape::line(
                vec![pt(0.12, 0.48), pt(0.5, 0.14), pt(0.88, 0.48)],
                s,
            ));
            painter.add(Shape::line(
                vec![
                    pt(0.22, 0.44),
                    pt(0.22, 0.88),
                    pt(0.78, 0.88),
                    pt(0.78, 0.44),
                ],
                s,
            ));
            painter.line_segment([pt(0.42, 0.88), pt(0.42, 0.62)], s);
            painter.line_segment([pt(0.42, 0.62), pt(0.58, 0.62)], s);
            painter.line_segment([pt(0.58, 0.62), pt(0.58, 0.88)], s);
        }
        Icon::Lock => {
            let body = Rect::from_min_max(pt(0.2, 0.46), pt(0.8, 0.9));
            painter.rect_stroke(body, CornerRadius::same(2), s, StrokeKind::Inside);
            let mut shackle = Vec::with_capacity(11);
            let sc = pt(0.5, 0.46);
            let sr = w * 0.19;
            for i in 0..=10 {
                let a = std::f32::consts::PI + std::f32::consts::PI * (i as f32 / 10.0);
                shackle.push(pos2(sc.x + a.cos() * sr, sc.y + a.sin() * sr));
            }
            painter.add(Shape::line(shackle, s));
            painter.circle_filled(pt(0.5, 0.68), sw * 0.9, color);
        }
        Icon::Search => {
            let sc = pt(0.43, 0.43);
            painter.circle_stroke(sc, w * 0.28, s);
            painter.line_segment([pt(0.64, 0.64), pt(0.88, 0.88)], s);
        }
        Icon::Star | Icon::StarFilled => {
            let mut pts = Vec::with_capacity(10);
            let outer = w.min(h) * 0.44;
            let inner = outer * 0.44;
            for i in 0..10 {
                let a = -std::f32::consts::FRAC_PI_2 + (i as f32) * std::f32::consts::PI / 5.0;
                let rad = if i % 2 == 0 { outer } else { inner };
                pts.push(pos2(c.x + a.cos() * rad, c.y + a.sin() * rad));
            }
            if icon == Icon::StarFilled {
                // Draw clean thick star outline + core fill (concave safe)
                painter.add(Shape::closed_line(pts, s));
                painter.circle_filled(c, inner * 0.92, color);
            } else {
                painter.add(Shape::closed_line(pts, s));
            }
        }
        Icon::Puzzle => {
            let box_r = Rect::from_min_max(pt(0.16, 0.28), pt(0.76, 0.88));
            painter.rect_stroke(box_r, CornerRadius::same(2), s, StrokeKind::Inside);
            painter.circle_stroke(pt(0.46, 0.22), w * 0.11, s);
            painter.circle_stroke(pt(0.82, 0.58), w * 0.11, s);
        }
        Icon::Download => {
            painter.line_segment([pt(0.5, 0.14), pt(0.5, 0.66)], s);
            painter.add(Shape::line(
                vec![pt(0.28, 0.46), pt(0.5, 0.68), pt(0.72, 0.46)],
                s,
            ));
            painter.add(Shape::line(
                vec![
                    pt(0.14, 0.72),
                    pt(0.14, 0.88),
                    pt(0.86, 0.88),
                    pt(0.86, 0.72),
                ],
                s,
            ));
        }
        Icon::Bookmark => {
            painter.add(Shape::closed_line(
                vec![
                    pt(0.22, 0.14),
                    pt(0.78, 0.14),
                    pt(0.78, 0.88),
                    pt(0.5, 0.68),
                    pt(0.22, 0.88),
                ],
                s,
            ));
        }
        Icon::Clock => {
            painter.circle_stroke(c, w.min(h) * 0.4, s);
            painter.add(Shape::line(
                vec![pt(0.5, 0.26), pt(0.5, 0.52), pt(0.68, 0.62)],
                s,
            ));
        }
        Icon::Settings => {
            let rad_out = w.min(h) * 0.42;
            let rad_in = w.min(h) * 0.30;
            painter.circle_stroke(c, rad_in, s);
            painter.circle_stroke(c, w.min(h) * 0.13, s);
            for i in 0..8 {
                let a = i as f32 * std::f32::consts::FRAC_PI_4;
                painter.line_segment(
                    [
                        pos2(c.x + a.cos() * rad_in, c.y + a.sin() * rad_in),
                        pos2(c.x + a.cos() * rad_out, c.y + a.sin() * rad_out),
                    ],
                    s,
                );
            }
        }
        Icon::Help => {
            painter.circle_stroke(c, w.min(h) * 0.41, s);
            painter.text(
                pos2(c.x, c.y + 0.5),
                Align2::CENTER_CENTER,
                "?",
                FontId::proportional((h * 0.58).max(9.0)),
                color,
            );
        }
        Icon::Plus => {
            painter.line_segment([pt(0.5, 0.18), pt(0.5, 0.82)], s);
            painter.line_segment([pt(0.18, 0.5), pt(0.82, 0.5)], s);
        }
        Icon::Close => {
            painter.line_segment([pt(0.24, 0.24), pt(0.76, 0.76)], s);
            painter.line_segment([pt(0.76, 0.24), pt(0.24, 0.76)], s);
        }
        Icon::Tab => {
            let outer = Rect::from_min_max(pt(0.12, 0.18), pt(0.88, 0.84));
            painter.rect_stroke(outer, CornerRadius::same(2), s, StrokeKind::Inside);
            painter.line_segment([pt(0.12, 0.40), pt(0.88, 0.40)], s);
        }
        Icon::Globe => {
            let rad = w.min(h) * 0.4;
            painter.circle_stroke(c, rad, s);
            painter.line_segment([pos2(c.x - rad, c.y), pos2(c.x + rad, c.y)], s);
            let mut meridian = Vec::with_capacity(20);
            for i in 0..20 {
                let a = (i as f32 / 20.0) * std::f32::consts::TAU;
                meridian.push(pos2(c.x + a.cos() * (rad * 0.48), c.y + a.sin() * rad));
            }
            painter.add(Shape::closed_line(meridian, s));
        }
        Icon::ShieldCheck => {
            painter.add(Shape::closed_line(
                vec![
                    pt(0.5, 0.1),
                    pt(0.86, 0.24),
                    pt(0.82, 0.58),
                    pt(0.5, 0.9),
                    pt(0.18, 0.58),
                    pt(0.14, 0.24),
                ],
                s,
            ));
            painter.add(Shape::line(
                vec![pt(0.34, 0.50), pt(0.46, 0.62), pt(0.68, 0.38)],
                s,
            ));
        }
        Icon::Trash => {
            painter.line_segment([pt(0.16, 0.26), pt(0.84, 0.26)], s);
            painter.line_segment([pt(0.36, 0.26), pt(0.36, 0.14)], s);
            painter.line_segment([pt(0.36, 0.14), pt(0.64, 0.14)], s);
            painter.line_segment([pt(0.64, 0.14), pt(0.64, 0.26)], s);
            painter.add(Shape::line(
                vec![
                    pt(0.24, 0.26),
                    pt(0.28, 0.88),
                    pt(0.72, 0.88),
                    pt(0.76, 0.26),
                ],
                s,
            ));
            painter.line_segment([pt(0.42, 0.42), pt(0.42, 0.72)], s);
            painter.line_segment([pt(0.58, 0.42), pt(0.58, 0.72)], s);
        }
        Icon::Folder => {
            painter.add(Shape::closed_line(
                vec![
                    pt(0.12, 0.22),
                    pt(0.40, 0.22),
                    pt(0.49, 0.34),
                    pt(0.88, 0.34),
                    pt(0.88, 0.82),
                    pt(0.12, 0.82),
                ],
                s,
            ));
        }
        Icon::Image => {
            let box_r = Rect::from_min_max(pt(0.12, 0.18), pt(0.88, 0.82));
            painter.rect_stroke(box_r, CornerRadius::same(2), s, StrokeKind::Inside);
            painter.circle_stroke(pt(0.34, 0.38), w * 0.08, s);
            painter.add(Shape::line(
                vec![pt(0.14, 0.78), pt(0.42, 0.52), pt(0.58, 0.66), pt(0.72, 0.52), pt(0.86, 0.72)],
                s,
            ));
        }
        Icon::Video => {
            let box_r = Rect::from_min_max(pt(0.12, 0.2), pt(0.88, 0.8));
            painter.rect_stroke(box_r, CornerRadius::same(2), s, StrokeKind::Inside);
            painter.add(Shape::closed_line(
                vec![pt(0.42, 0.35), pt(0.68, 0.5), pt(0.42, 0.65)],
                s,
            ));
        }
        Icon::News => {
            let box_r = Rect::from_min_max(pt(0.14, 0.18), pt(0.86, 0.82));
            painter.rect_stroke(box_r, CornerRadius::same(2), s, StrokeKind::Inside);
            painter.line_segment([pt(0.28, 0.36), pt(0.72, 0.36)], s);
            painter.line_segment([pt(0.28, 0.52), pt(0.72, 0.52)], s);
            painter.line_segment([pt(0.28, 0.68), pt(0.56, 0.68)], s);
        }
        Icon::MapPin => {
            painter.circle_stroke(pt(0.5, 0.38), w * 0.24, s);
            painter.add(Shape::line(
                vec![pt(0.3, 0.5), pt(0.5, 0.88), pt(0.7, 0.5)],
                s,
            ));
            painter.circle_filled(pt(0.5, 0.38), sw * 0.9, color);
        }
        Icon::Code => {
            painter.add(Shape::line(
                vec![pt(0.36, 0.26), pt(0.14, 0.5), pt(0.36, 0.74)],
                s,
            ));
            painter.add(Shape::line(
                vec![pt(0.64, 0.26), pt(0.86, 0.5), pt(0.64, 0.74)],
                s,
            ));
            painter.line_segment([pt(0.55, 0.22), pt(0.45, 0.78)], s);
        }
        Icon::ExternalLink => {
            painter.add(Shape::line(
                vec![
                    pt(0.46, 0.22),
                    pt(0.18, 0.22),
                    pt(0.18, 0.82),
                    pt(0.78, 0.82),
                    pt(0.78, 0.54),
                ],
                s,
            ));
            painter.line_segment([pt(0.46, 0.54), pt(0.84, 0.16)], s);
            painter.add(Shape::line(
                vec![pt(0.58, 0.16), pt(0.84, 0.16), pt(0.84, 0.42)],
                s,
            ));
        }
        Icon::User => {
            painter.circle_stroke(pt(0.5, 0.32), w * 0.19, s);
            let mut arc = Vec::with_capacity(11);
            let sc = pt(0.5, 0.88);
            let rx = w * 0.34;
            let ry = h * 0.30;
            for i in 0..=10 {
                let a = std::f32::consts::PI + std::f32::consts::PI * (i as f32 / 10.0);
                arc.push(pos2(sc.x + a.cos() * rx, sc.y + a.sin() * ry));
            }
            painter.add(Shape::line(arc, s));
        }
        Icon::Info => {
            painter.circle_stroke(c, w.min(h) * 0.4, s);
            painter.circle_filled(pt(0.5, 0.32), sw * 0.7, color);
            painter.line_segment([pt(0.5, 0.48), pt(0.5, 0.72)], s);
        }
        Icon::Sliders => {
            painter.line_segment([pt(0.14, 0.28), pt(0.86, 0.28)], s);
            painter.line_segment([pt(0.14, 0.50), pt(0.86, 0.50)], s);
            painter.line_segment([pt(0.14, 0.72), pt(0.86, 0.72)], s);
            painter.circle_filled(pt(0.36, 0.28), sw * 1.4, color);
            painter.circle_filled(pt(0.66, 0.50), sw * 1.4, color);
            painter.circle_filled(pt(0.42, 0.72), sw * 1.4, color);
        }
        Icon::Cpu => {
            let box_r = Rect::from_min_max(pt(0.24, 0.24), pt(0.76, 0.76));
            painter.rect_stroke(box_r, CornerRadius::same(2), s, StrokeKind::Inside);
            for t in [0.38, 0.62] {
                painter.line_segment([pt(t, 0.1), pt(t, 0.24)], s);
                painter.line_segment([pt(t, 0.76), pt(t, 0.9)], s);
                painter.line_segment([pt(0.1, t), pt(0.24, t)], s);
                painter.line_segment([pt(0.76, t), pt(0.9, t)], s);
            }
        }
        Icon::Check => {
            painter.add(Shape::line(
                vec![pt(0.18, 0.52), pt(0.4, 0.74), pt(0.82, 0.26)],
                s,
            ));
        }
        Icon::Sparkles => {
            painter.line_segment([pt(0.5, 0.12), pt(0.5, 0.88)], s);
            painter.line_segment([pt(0.12, 0.5), pt(0.88, 0.5)], s);
            painter.line_segment([pt(0.28, 0.28), pt(0.72, 0.72)], Stroke::new(sw * 0.8, color));
            painter.line_segment([pt(0.72, 0.28), pt(0.28, 0.72)], Stroke::new(sw * 0.8, color));
        }
        Icon::Key => {
            painter.circle_stroke(pt(0.32, 0.5), w * 0.2, s);
            painter.line_segment([pt(0.52, 0.5), pt(0.88, 0.5)], s);
            painter.line_segment([pt(0.72, 0.5), pt(0.72, 0.68)], s);
            painter.line_segment([pt(0.84, 0.5), pt(0.84, 0.64)], s);
        }
        Icon::LayoutGrid => {
            for (x0, y0) in [(0.14, 0.14), (0.56, 0.14), (0.14, 0.56), (0.56, 0.56)] {
                let r_box = Rect::from_min_max(pt(x0, y0), pt(x0 + 0.30, y0 + 0.30));
                painter.rect_stroke(r_box, CornerRadius::same(2), s, StrokeKind::Inside);
            }
        }
        Icon::Columns => {
            let outer = Rect::from_min_max(pt(0.12, 0.18), pt(0.88, 0.82));
            painter.rect_stroke(outer, CornerRadius::same(2), s, StrokeKind::Inside);
            painter.line_segment([pt(0.5, 0.18), pt(0.5, 0.82)], s);
        }
        Icon::Share => {
            painter.add(Shape::line(
                vec![
                    pt(0.18, 0.52),
                    pt(0.18, 0.84),
                    pt(0.82, 0.84),
                    pt(0.82, 0.52),
                ],
                s,
            ));
            painter.line_segment([pt(0.5, 0.62), pt(0.5, 0.16)], s);
            painter.add(Shape::line(
                vec![pt(0.3, 0.34), pt(0.5, 0.16), pt(0.7, 0.34)],
                s,
            ));
        }
    }
}

/// Square icon-only button with smooth hover pill highlight.
pub fn icon_button(
    ui: &mut egui::Ui,
    icon: Icon,
    box_size: f32,
    icon_size: f32,
    enabled: bool,
    active: bool,
    p: &Palette,
    tooltip: &str,
) -> Response {
    let sense = if enabled {
        Sense::click()
    } else {
        Sense::hover()
    };
    let (rect, mut resp) = ui.allocate_exact_size(Vec2::splat(box_size), sense);
    if enabled {
        resp = resp.on_hover_cursor(CursorIcon::PointingHand);
    }
    if !tooltip.is_empty() {
        resp = resp.on_hover_text(tooltip);
    }

    if ui.is_rect_visible(rect) {
        let bg = if active {
            p.chip
        } else if enabled && resp.hovered() {
            p.surface_hover
        } else {
            Color32::TRANSPARENT
        };
        if bg != Color32::TRANSPARENT {
            ui.painter()
                .rect_filled(rect, CornerRadius::same(7), bg);
        }
        let color = if !enabled {
            p.text_muted.linear_multiply(0.45)
        } else if active || resp.hovered() {
            p.text_primary
        } else {
            p.text_secondary
        };
        let icon_rect = Rect::from_center_size(rect.center(), Vec2::splat(icon_size));
        draw_icon(ui.painter(), icon_rect, icon, color);
    }

    resp
}

/// Properly left-aligned sidebar navigation row with icon and label.
pub fn nav_row(
    ui: &mut egui::Ui,
    icon: Icon,
    label: &str,
    active: bool,
    height: f32,
    p: &Palette,
) -> Response {
    let w = ui.available_width();
    let (rect, resp) = ui.allocate_exact_size(vec2(w, height), Sense::click());
    let resp = resp.on_hover_cursor(CursorIcon::PointingHand);

    if ui.is_rect_visible(rect) {
        let bg = if active {
            p.active_tab
        } else if resp.hovered() {
            p.hover
        } else {
            Color32::TRANSPARENT
        };
        if bg != Color32::TRANSPARENT {
            ui.painter()
                .rect_filled(rect, CornerRadius::same(7), bg);
        }
        let icon_color = if active || resp.hovered() {
            p.text_primary
        } else {
            p.text_muted
        };
        let text_color = if active || resp.hovered() {
            p.text_primary
        } else {
            p.text_secondary
        };

        let icon_rect = Rect::from_center_size(pos2(rect.left() + 18.0, rect.center().y), Vec2::splat(16.0));
        draw_icon(ui.painter(), icon_rect, icon, icon_color);

        ui.painter().text(
            pos2(rect.left() + 36.0, rect.center().y),
            Align2::LEFT_CENTER,
            label,
            if active {
                fonts::semibold(13.0)
            } else {
                fonts::regular(13.0)
            },
            text_color,
        );
    }

    resp
}

/// Flat bordered toolbar action button with vector icon and label (e.g. Share, Split View).
pub fn toolbar_pill_button(
    ui: &mut egui::Ui,
    icon: Option<Icon>,
    label: &str,
    p: &Palette,
) -> Response {
    let galley = ui.painter().layout_no_wrap(
        label.to_string(),
        FontId::proportional(12.0),
        p.text_secondary,
    );
    let icon_space = if icon.is_some() { 19.0 } else { 0.0 };
    let w = (galley.size().x + icon_space + 22.0).ceil();
    let (rect, resp) = ui.allocate_exact_size(vec2(w, 29.0), Sense::click());
    let resp = resp.on_hover_cursor(CursorIcon::PointingHand);

    if ui.is_rect_visible(rect) {
        let bg = if resp.hovered() {
            p.surface_hover
        } else {
            p.surface
        };
        let border_c = if resp.hovered() {
            p.border_strong
        } else {
            p.border
        };
        ui.painter()
            .rect_filled(rect, CornerRadius::same(7), bg);
        ui.painter()
            .rect_stroke(rect, CornerRadius::same(7), Stroke::new(1.0, border_c), StrokeKind::Inside);

        let fg = if resp.hovered() {
            p.text_primary
        } else {
            p.text_secondary
        };

        let text_x = if let Some(ic) = icon {
            let ic_rect = Rect::from_center_size(pos2(rect.left() + 16.0, rect.center().y), Vec2::splat(14.0));
            draw_icon(ui.painter(), ic_rect, ic, fg);
            rect.left() + 29.0
        } else {
            rect.left() + 11.0
        };

        ui.painter().text(
            pos2(text_x, rect.center().y),
            Align2::LEFT_CENTER,
            label,
            FontId::proportional(12.0),
            fg,
        );
    }

    resp
}

/// Sleek iOS/Chrome-style pill toggle switch.
pub fn toggle_switch(ui: &mut egui::Ui, on: &mut bool, p: &Palette) -> Response {
    let desired_size = vec2(38.0, 22.0);
    let (rect, mut resp) = ui.allocate_exact_size(desired_size, Sense::click());
    resp = resp.on_hover_cursor(CursorIcon::PointingHand);
    if resp.clicked() {
        *on = !*on;
        resp.mark_changed();
    }
    if ui.is_rect_visible(rect) {
        let anim = ui.ctx().animate_bool_responsive(resp.id, *on);
        let off_bg = if p.is_dark {
            Color32::from_rgb(63, 67, 76)
        } else {
            Color32::from_rgb(203, 208, 217)
        };
        let on_bg = if p.accent == p.btn_bg && p.is_dark {
            Color32::from_rgb(16, 185, 129)
        } else {
            p.accent
        };
        let bg = lerp_color(off_bg, on_bg, anim);
        ui.painter()
            .rect_filled(rect, CornerRadius::same(11), bg);

        let knob_r = 7.5;
        let x = egui::lerp((rect.left() + 11.0)..=(rect.right() - 11.0), anim);
        ui.painter()
            .circle_filled(pos2(x, rect.center().y), knob_r, Color32::WHITE);
    }
    resp
}

fn lerp_color(a: Color32, b: Color32, t: f32) -> Color32 {
    let lerp = |x: u8, y: u8| (x as f32 + (y as f32 - x as f32) * t).round().clamp(0.0, 255.0) as u8;
    Color32::from_rgba_unmultiplied(
        lerp(a.r(), b.r()),
        lerp(a.g(), b.g()),
        lerp(a.b(), b.b()),
        lerp(a.a(), b.a()),
    )
}

/// Reusable rounded search box with left magnifier icon and inline clear button.
pub fn search_box(
    ui: &mut egui::Ui,
    text: &mut String,
    hint: &str,
    width: f32,
    height: f32,
    p: &Palette,
) -> Response {
    let mut inner_resp: Option<Response> = None;
    Frame::new()
        .fill(p.input)
        .stroke(Stroke::new(1.0, p.border))
        .corner_radius(CornerRadius::same(8))
        .inner_margin(Margin::symmetric(10, 0))
        .show(ui, |ui| {
            ui.set_width((width - 20.0).max(80.0));
            ui.set_height(height);
            ui.horizontal_centered(|ui| {
                let (ic_r, _) = ui.allocate_exact_size(Vec2::splat(14.0), Sense::hover());
                draw_icon(ui.painter(), ic_r, Icon::Search, p.text_muted);
                let clear_space = if text.is_empty() { 0.0 } else { 22.0 };
                let input_w = (ui.available_width() - clear_space).max(50.0);
                let resp = ui.add_sized(
                    vec2(input_w, height - 4.0),
                    egui::TextEdit::singleline(text)
                        .frame(false)
                        .hint_text(RichText::new(hint).color(p.text_muted)),
                );
                if !text.is_empty()
                    && icon_button(ui, Icon::Close, 18.0, 11.0, true, false, p, "Clear").clicked()
                {
                    text.clear();
                }
                inner_resp = Some(resp);
            });
        });
    inner_resp.expect("search_box inner response")
}

/// Solid high-contrast primary button.
pub fn primary_button(ui: &mut egui::Ui, label: &str, p: &Palette) -> Response {
    ui.add(
        egui::Button::new(
            RichText::new(label)
                .font(fonts::semibold(12.5))
                .color(p.btn_fg),
        )
        .fill(p.btn_bg)
        .corner_radius(CornerRadius::same(7))
        .min_size(vec2(0.0, 31.0)),
    )
    .on_hover_cursor(CursorIcon::PointingHand)
}

/// Bordered flat secondary button.
pub fn secondary_button(ui: &mut egui::Ui, label: &str, p: &Palette) -> Response {
    ui.add(
        egui::Button::new(RichText::new(label).size(12.5).color(p.text_primary))
            .fill(p.surface)
            .stroke(Stroke::new(1.0, p.border_strong))
            .corner_radius(CornerRadius::same(7))
            .min_size(vec2(0.0, 31.0)),
    )
    .on_hover_cursor(CursorIcon::PointingHand)
}

/// Subtle red-tinted destructive button matching the Fogser History screen.
pub fn danger_button(ui: &mut egui::Ui, label: &str, p: &Palette) -> Response {
    ui.add(
        egui::Button::new(RichText::new(label).size(12.5).color(p.danger_fg))
            .fill(p.danger_bg)
            .stroke(Stroke::new(1.0, p.danger_fg.linear_multiply(0.35)))
            .corner_radius(CornerRadius::same(7))
            .min_size(vec2(0.0, 31.0)),
    )
    .on_hover_cursor(CursorIcon::PointingHand)
}

/// Rounded surface card container with subtle hairline border.
pub fn card_frame(p: &Palette, padding: i8, radius: u8) -> Frame {
    Frame::new()
        .fill(p.surface)
        .stroke(Stroke::new(1.0, p.border))
        .corner_radius(CornerRadius::same(radius))
        .inner_margin(Margin::same(padding))
}

/// Standard toggle row used inside Settings cards.
pub fn setting_toggle_row(
    ui: &mut egui::Ui,
    title: &str,
    description: &str,
    value: &mut bool,
    p: &Palette,
) -> bool {
    let mut changed = false;
    ui.horizontal(|ui| {
        ui.vertical(|ui| {
            ui.set_max_width((ui.available_width() - 56.0).max(120.0));
            ui.label(RichText::new(title).size(13.5).color(p.text_primary));
            if !description.is_empty() {
                ui.label(RichText::new(description).size(12.0).color(p.text_muted));
            }
        });
        ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
            if toggle_switch(ui, value, p).changed() {
                changed = true;
            }
        });
    });
    changed
}

/// Draws a subtle hairline divider across the full available width.
pub fn hairline_divider(ui: &mut egui::Ui, color: Color32) {
    let w = ui.available_width();
    let (rect, _) = ui.allocate_exact_size(vec2(w, 1.0), Sense::hover());
    ui.painter()
        .line_segment([rect.left_center(), rect.right_center()], Stroke::new(1.0, color));
}
