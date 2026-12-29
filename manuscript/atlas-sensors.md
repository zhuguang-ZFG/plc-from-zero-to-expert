# 传感器与执行器实物图集

想把照片和动作对应起来？新增[从实物到动作](atlas-hardware.md)，配接触器、气缸、编码器、定位与故障恢复的分步讲解。

先找感应面、安装点与过程接口，再核对接线形式和动作反馈。

照片按各自的许可发布，不受本书原创图许可覆盖。实拍用于识别部件和安装关系，不作为接线或选型依据。

## 开关量检测

### S01　螺纹式电感接近开关 {#s01}

![圆柱头的感应面与螺纹壳体](assets/sensors/s01-inductive-proximity.jpg)

*图 S-1：从感应面找检测方向，从螺纹找固定位置。外观不能判定 PNP/NPN 或常开/常闭，要查铭牌和手册。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Pepperl%2BFuchs_inductive_proximity_switch_3RG4113-3AG33-PF.jpg>)；作者：Lucasbosch；许可：[CC BY-SA 3.0](<https://creativecommons.org/licenses/by-sa/3.0>)；处理：按比例缩放、重编码为 JPEG（900 × 600 px），未裁切。

### S02　装在翻板上的电感传感器 {#s02}

![翻板侧的传感器、支架和金属目标](assets/sensors/s02-installed-inductive.jpg)

*图 S-2：开关随翻板位置变化，不直接测量物料多少。读图时先找目标与感应头的相对位置，再核对动作间隙。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Induktivsensor_an_einer_%C3%9Cberf%C3%BCllungsklappe.jpg>)；作者：HTL-Mödchen23；许可：[CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>)；处理：按比例缩放、重编码为 JPEG（900 × 711 px），未裁切。

### S03　回归反射式光电开关 {#s03}

![蓝色回归反射式光电传感器的侧面和光学窗口](assets/sensors/s03-retroreflective-photoeye.jpg)

*图 S-3：发射和接收在同一壳体，回程光路需要反光板。安装时应确保目标确实遮断有效光路。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:SICK_WL12G-3B2531_Photoelectric_reflex_switch_angled_upright.png>)；作者：Lucasbosch；许可：[CC BY-SA 3.0](<https://creativecommons.org/licenses/by-sa/3.0>)；处理：按比例缩放、重编码为 JPEG（586 × 900 px），未裁切。

### S04　支架上的光电检测头 {#s04}

![带透镜和支架的光电检测头](assets/sensors/s04-mounted-photoeye.jpg)

*图 S-4：镜头朝向决定检测区域，支架松动或透镜积尘都可能诱发间歇误检。先核查机械与光路，再去改程序。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Photoelectric_sensor.jpg>)；作者：Honmingjun；许可：[CC BY-SA 3.0](<https://creativecommons.org/licenses/by-sa/3.0>)；处理：按比例缩放、重编码为 JPEG（508 × 900 px），未裁切。

### S05　机械滚轮限位开关 {#s05}

![装在结构件上的滚轮摆臂限位开关](assets/sensors/s05-roller-limit.jpg)

*图 S-5：滚轮、摆臂和壳体是三处检查点。这个位置检测实例不表明开关可以承担安全限位。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Eindschakelaar_op_de_Mallegatsluis_in_Gouda.JPG>)；作者：S.J. de Waard；许可：[CC BY 2.5](<https://creativecommons.org/licenses/by/2.5>)；处理：按比例缩放、重编码为 JPEG（900 × 676 px），未裁切。

### S06　带操作片的微动开关 {#s06}

![有杠杆与插片端子的微动开关](assets/sensors/s06-lever-microswitch.jpg)

*图 S-6：短行程杠杆将机械位置传给内部触点；COM、NO、NC 以端子标识和数据表为准。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:LimitSwitch_CherryD43X.jpg>)；作者：Pradeep717；许可：[CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>)；处理：按比例缩放、重编码为 JPEG（900 × 675 px），未裁切。

## 运动与位置

### S07　轴式绝对编码器 {#s07}

![带伸出轴与侧向电连接器的绝对编码器](assets/sensors/s07-absolute-encoder.jpg)

*图 S-7：除了轴径和固定形式，还要核对通信协议、单圈/多圈数据和启动后的参考位置。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Rotatory_EnDat_Encoder.jpg>)；作者：IP83；许可：[CC BY-SA 3.0](<https://creativecommons.org/licenses/by-sa/3.0/>)；处理：按比例缩放、重编码为 JPEG（900 × 808 px），未裁切。

### S08　槽盘与叉形光电头 {#s08}

![带开槽圆盘与叉形光电头的增量编码结构](assets/sensors/s08-slotted-encoder.jpg)

*图 S-8：槽盘经过光路时进行遮挡与通光。读位移时必须结合边沿计数和每转脉冲数。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Inkrementalgeber_mit_gabellichtschranke.JPG>)；作者：Tycho；许可：[CC BY-SA 3.0](<https://creativecommons.org/licenses/by-sa/3.0>)；处理：按比例缩放、重编码为 JPEG（702 × 900 px），未裁切。

### S09　空心轴增量编码器 {#s09}

![穿入编码器空心轴的轴和壳体固定件](assets/sensors/s09-hollow-shaft-encoder.jpg)

*图 S-9：空心轴的定心与壳体止转是两件事；外观相似的编码器也可能有不同信号接口。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:RotaryIncrementalEncoder.jpg>)；作者：Lambtron；许可：[CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>)；处理：按比例缩放、重编码为 JPEG（900 × 656 px），未裁切。

## 工艺量与安装

### S10　螺纹口压力变送器 {#s10}

![一端为过程螺纹、另一端为电气连接的压力变送器](assets/sensors/s10-threaded-pressure.jpg)

*图 S-10：先分清接触介质的一侧和电连接侧。选型时核对表压或绝压、量程、密封和输出形式。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Druckmessumformer.jpg>)；作者：de:Benutzer:Bro37；许可：[公有领域（原页许可说明）](<https://commons.wikimedia.org/wiki/File:Druckmessumformer.jpg#Licensing>)；处理：未放大，重编码为 JPEG（390 × 500 px），未裁切。

### S11　潜水式压力变送器 {#s11}

![供远程显示使用的潜水压力传感单元](assets/sensors/s11-submersible-pressure.jpg)

*图 S-11：有些液位测量靠液柱压力推算，不能只套量程；同时确认安装深度、介质密度和压力基准。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Submersible_pressure_transducer_for_remote_display_P8160015.jpg>)；作者：Peter Southwood；许可：[CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>)；处理：按比例缩放、重编码为 JPEG（900 × 675 px），未裁切。

### S12　护套式热电偶 {#s12}

![细长可弯护套和引出端](assets/sensors/s12-sheathed-thermocouple.jpg)

*图 S-12：测量端在探杆端部，安装深度和热传导会影响响应。允许弯折的部位与半径须查器件规格。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Mantelthermoelement.jpg>)；作者：Saure；许可：[CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>)；处理：按比例缩放、重编码为 JPEG（879 × 900 px），未裁切。

### S13　热电偶线与专用插头 {#s13}

![热电偶线圈和有方向的黄色插头](assets/sensors/s13-thermocouple-connector.jpg)

*图 S-13：更换延长线与插头时要核对分度号、极性和端接处温度；不要仅凭颜色辨认。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Thermocouple_wire_with_plug.jpg>)；作者：Achim Hering；许可：[CC BY 3.0](<https://creativecommons.org/licenses/by/3.0>)；处理：按比例缩放、重编码为 JPEG（900 × 675 px），未裁切。

### S14　储罐支脚下的称重传感器 {#s14}

![安装在储罐支腿和基座之间的称重单元](assets/sensors/s14-tank-load-cell.jpg)

*图 S-14：载荷要经过传感器；刚性管道或额外支撑可能分担载荷，使读数偏低。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Load_Cell_fitted_under_a_chemical_tank.jpg>)；作者：GRALISTAIR；许可：[CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>)；处理：按比例缩放、重编码为 JPEG（900 × 675 px），未裁切。

### S15　拉力链式称重传感器 {#s15}

![两端带孔、侧面引线的拉力传感器](assets/sensors/s15-tension-load-cell.jpg)

*图 S-15：两端孔对应受力路径，电缆不承重。配套读数须按传感器和放大器规格标定。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:DCL10-5t.jpg>)；作者：Daraceleste；许可：[CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>)；处理：按比例缩放、重编码为 JPEG（900 × 525 px），未裁切。

## 气动执行与反馈

### S16　小型直线气缸 {#s16}

![圆形缸筒、杆端安装孔与气口的小型气缸](assets/sensors/s16-pneumatic-cylinder.jpg)

*图 S-16：缸筒固定与杆端连接分别核对，再找气口和到位检测。照片铭牌不是实验压力建议。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:A_pneumatic_cylinder_(Max._press_1.0MPa).jpg>)；作者：Jonashtand；许可：[CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>)；处理：按比例缩放、重编码为 JPEG（900 × 366 px），未裁切。

### S17　滑台上的气缸 {#s17}

![驱动滑块的气缸、相邻导轨和气管](assets/sensors/s17-guided-air-slide.jpg)

*图 S-17：导轨承受侧向载荷，气缸提供推拉。若命令已到而位置不变，隔离气源和储能后排查滑块、气路与传感器。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Kaffeemaschine_2.0_Schieber_und_Pneumatikzylinder_ICEBE_B25.jpg>)；作者：Best Tech Nick 25；许可：[CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>)；处理：按比例缩放、重编码为 JPEG（900 × 485 px），未裁切。

### S18　气动阀线圈与连接器 {#s18}

![带直流额定字样的线圈和透明连接器](assets/sensors/s18-solenoid-coil.jpg)

*图 S-18：照片展示的是电控端。即使连接器指示灯亮，也要另查阀芯、气压与执行端反馈。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Solenoid_coil_of_a_pneumatic_valve.jpg>)；作者：Sarah Adrita；许可：[CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>)；处理：按比例缩放、重编码为 JPEG（900 × 673 px），未裁切。

### S19　带电磁先导的阀组件 {#s19}

![电磁先导阀位于阀体一侧的组件](assets/sensors/s19-air-valve-assembly.jpg)

*图 S-19：把线圈连接器、先导阀与主体分开辨认；选型要核对常态、口位和失电后的行为。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Solenoid_valve_2019.jpg>)；作者：ToT89；许可：[CC BY-SA 4.0](<https://creativecommons.org/licenses/by-sa/4.0>)；处理：按比例缩放、重编码为 JPEG（900 × 506 px），未裁切。

### S20　水管阀门的气动回转执行器 {#s20}

![装在大型水管阀上的气动齿条齿轮执行器](assets/sensors/s20-rotary-valve-actuator.jpg)

*图 S-20：与直线气缸不同，这类装置把气动行程变成转角。阀位反馈和失气后的安全位置需要独立验证。*

来源：[Wikimedia Commons 原始文件页](<https://commons.wikimedia.org/wiki/File:Pneumatic_Rack_and_Pinion_Actuators.JPG>)；作者：Z22；许可：[CC BY-SA 3.0](<https://creativecommons.org/licenses/by-sa/3.0>)；处理：按比例缩放、重编码为 JPEG（668 × 900 px），未裁切。
