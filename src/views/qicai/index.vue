<template>
  <div class="qicai-page" v-loading="loading">
    <header class="page-head">
      <div>
        <p class="eyebrow">QICAI OPERATIONS</p>
        <h1>{{ sectionTitle }}</h1>
        <p>{{ sectionCopy }}</p>
      </div>
      <el-button @click="load">刷新数据</el-button>
    </header>

    <StoreSettings v-if="section === 'dashboard' || section === 'products'" />
    <section v-if="section === 'dashboard' || section === 'products'" class="surface" style="margin-bottom:20px"><el-button @click="warehouseDrawer = true">前置仓管理</el-button><span style="margin-left:16px;color:#666">维护个人下单可选的收货仓点</span></section>
    <template v-if="section === 'dashboard'">
      <div class="metrics-grid">
        <article v-for="item in metrics" :key="item.label" class="metric-card">
          <span>{{ item.label }}</span><strong>{{ item.value }}</strong><small>{{ item.note }}</small>
        </article>
      </div>
      <section class="surface">
        <div class="surface-title"><h2>最近订单</h2><el-button text @click="$router.push('/qicai/orders')">查看全部</el-button></div>
        <el-table :data="dashboard.recentOrders || []" empty-text="暂无订单">
          <el-table-column prop="orderNo" label="订单编号" min-width="200" />
          <el-table-column prop="customerName" label="客户" min-width="130" />
          <el-table-column label="类型" width="90"><template #default="{ row }">{{ audienceLabel(row.audience) }}</template></el-table-column>
          <el-table-column label="状态" width="110"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="金额" width="130" align="right"><template #default="{ row }">¥{{ money(row.payableAmount) }}</template></el-table-column>
          <el-table-column label="创建时间" min-width="170"><template #default="{ row }">{{ dateTime(row.createdAt) }}</template></el-table-column>
        </el-table>
      </section>
    </template>

    <template v-else-if="section === 'customers'">
      <section class="surface">
        <div class="toolbar">
          <el-input v-model="filters.keyword" clearable placeholder="手机号、联系人、企业名称或税号" @keyup.enter="search" />
          <el-select v-model="filters.audience" clearable placeholder="账号类型"><el-option label="企业客户" value="business" /><el-option label="个人客户" value="consumer" /></el-select>
          <el-button @click="salesDrawer = true">销售员管理</el-button>
          <el-select v-model="filters.status" clearable placeholder="账号状态"><el-option v-for="item in customerStatuses" :key="item.value" :label="item.label" :value="item.value" /></el-select>
          <el-button type="primary" @click="search">查询</el-button>
          <el-button @click="resetFilters">重置</el-button>
        </div>
        <el-table :data="rows" empty-text="暂无客户">
          <el-table-column prop="id" label="ID" width="70" />
          <el-table-column label="客户" min-width="190"><template #default="{ row }"><strong>{{ row.companyName || row.contactName }}</strong><div class="muted">{{ row.phone }}</div></template></el-table-column>
          <el-table-column label="类型" width="100"><template #default="{ row }">{{ audienceLabel(row.audience) }}</template></el-table-column>
          <el-table-column prop="contactName" label="联系人" min-width="110" />
          <el-table-column label="所属销售员" min-width="145"><template #default="{ row }"><template v-if="row.audience === 'business'">{{ row.salesName || '未分配' }} <el-button link type="primary" @click="assignSales(row)">分配</el-button></template><span v-else>—</span></template></el-table-column>
          <el-table-column prop="taxId" label="纳税识别码" min-width="180" show-overflow-tooltip />
          <el-table-column prop="address" label="住址" min-width="180" show-overflow-tooltip />
          <el-table-column label="状态" width="110"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="操作" width="230" fixed="right"><template #default="{ row }">
            <el-button v-if="row.status !== 'ACTIVE'" link type="success" @click="changeCustomer(row, 'ACTIVE')">通过/启用</el-button>
            <el-button v-if="row.status === 'PENDING'" link type="danger" @click="changeCustomer(row, 'REJECTED')">驳回</el-button>
            <el-button v-if="row.status === 'ACTIVE'" link type="warning" @click="changeCustomer(row, 'DISABLED')">停用</el-button>
          </template></el-table-column>
        </el-table>
        <pagination v-show="total > 0" :total="total" v-model:page="filters.pageNum" v-model:limit="filters.pageSize" @pagination="load" />
      </section>
    </template>

    <template v-else-if="section === 'products'">
      <section class="surface">
        <div class="toolbar">
          <el-input v-model="filters.keyword" clearable placeholder="商品名称或 SKU" @keyup.enter="search" />
          <el-select v-model="filters.status" clearable placeholder="状态"><el-option label="上架" value="ACTIVE" /><el-option label="下架" value="INACTIVE" /></el-select>
          <el-button type="primary" @click="search">查询</el-button><el-button @click="resetFilters">重置</el-button>
          <el-button class="push-right" @click="brandDrawer = true">品牌管理</el-button><el-button type="primary" @click="openProduct()">新增商品</el-button>
        </div>
        <el-table :data="rows" empty-text="暂无商品">
          <el-table-column prop="sku" label="SKU" min-width="140" />
          <el-table-column prop="businessName" label="B端商品名称" min-width="220" show-overflow-tooltip /><el-table-column prop="consumerName" label="C端商品名称" min-width="220" show-overflow-tooltip />
          <el-table-column prop="category" label="分类" width="110" />
          <el-table-column prop="brandName" label="所属品牌" min-width="130" />
          <el-table-column label="B端价" width="120" align="right"><template #default="{ row }">¥{{ money(row.businessPrice) }}</template></el-table-column>
          <el-table-column label="C端价" width="120" align="right"><template #default="{ row }">¥{{ money(row.consumerPrice) }}</template></el-table-column>
          <el-table-column prop="stock" label="库存" width="90" align="right" />
          <el-table-column label="状态" width="90"><template #default="{ row }"><el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="操作" width="130" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="openProduct(row)">编辑</el-button><el-button link type="danger" @click="removeProduct(row)">删除</el-button></template></el-table-column>
        </el-table>
        <pagination v-show="total > 0" :total="total" v-model:page="filters.pageNum" v-model:limit="filters.pageSize" @pagination="load" />
      </section>
    </template>

    <template v-else-if="section === 'couriers'">
      <section class="surface">
        <div class="toolbar"><el-button class="push-right" type="primary" @click="openCourier()">新增配送员</el-button></div>
        <el-table :data="rows" empty-text="暂无配送员，请先创建账号">
          <el-table-column prop="id" label="ID" width="70" />
          <el-table-column prop="name" label="姓名" min-width="130" />
          <el-table-column prop="phone" label="手机号" min-width="145" />
          <el-table-column prop="vehicleNo" label="车牌号" min-width="130" />
          <el-table-column label="接单状态" width="110"><template #default="{ row }"><el-tag :type="row.available ? 'success' : 'info'">{{ row.available ? '可接单' : '暂停接单' }}</el-tag></template></el-table-column>
          <el-table-column label="账号状态" width="100"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="操作" width="130" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="openCourier(row)">编辑</el-button><el-button link type="danger" @click="removeCourier(row)">删除</el-button></template></el-table-column>
        </el-table>
      </section>
    </template>

    <template v-else-if="section === 'orders'">
      <section class="surface">
        <el-tabs :model-value="orderAudience" @update:model-value="selectOrderAudience"><el-tab-pane label="C端订单 · 按前置仓" name="consumer" /><el-tab-pane label="B端订单" name="business" /></el-tabs>
        <template v-if="orderAudience === 'consumer' && orderWarehouse === null">
          <div class="surface-title"><h2>C端前置仓</h2><span class="muted">选择前置仓查看该仓全部订单</span></div>
          <el-table :data="orderFolders" empty-text="暂无前置仓" class="warehouse-folders" @row-click="openOrderWarehouse">
            <el-table-column label="前置仓" min-width="230"><template #default="{ row }"><strong>{{ row.name }}</strong><div class="muted">{{ row.address }}</div><small v-if="row.status === 'INACTIVE'" class="muted">已停用，历史订单保留</small></template></el-table-column>
            <el-table-column prop="total" label="全部订单" width="100" /><el-table-column label="待支付" width="100"><template #default="{ row }">{{ row.pendingPayment || 0 }}</template></el-table-column><el-table-column label="待发货" width="100"><template #default="{ row }">{{ row.pendingShipment || 0 }}</template></el-table-column><el-table-column label="配送中" width="100"><template #default="{ row }">{{ row.delivering || 0 }}</template></el-table-column><el-table-column label="已完成" width="100"><template #default="{ row }">{{ row.completed || 0 }}</template></el-table-column>
            <el-table-column label="操作" width="125"><template #default="{ row }"><el-button link type="primary" @click.stop="openOrderWarehouse(row)">查看仓内订单</el-button></template></el-table-column>
          </el-table>
        </template>
        <template v-else>
        <div v-if="orderAudience === 'consumer'" class="surface-title"><el-button @click="backToWarehouses">返回前置仓</el-button><h2>{{ warehouseName }}</h2><span class="muted">{{ total }} 笔订单</span></div>
        <div class="toolbar">
          <el-input v-model="filters.keyword" clearable placeholder="订单号、联系人或电话" @keyup.enter="search" />
          <el-select v-model="filters.status" clearable placeholder="订单状态"><el-option v-for="item in orderStatuses" :key="item.value" :label="item.label" :value="item.value" /></el-select>
          <el-button type="primary" @click="search">查询</el-button><el-button @click="resetFilters">重置</el-button>
        </div>
        <el-table :data="rows" empty-text="暂无订单">
          <el-table-column prop="orderNo" label="订单编号" min-width="205" />
          <el-table-column label="客户" min-width="150"><template #default="{ row }">{{ row.companyName || row.contactName }}<div class="muted">{{ audienceLabel(row.audience) }}</div></template></el-table-column>
          <el-table-column label="支付" width="120"><template #default="{ row }">{{ paymentLabel(row.paymentStatus) }}</template></el-table-column><el-table-column label="金额" width="120" align="right"><template #default="{ row }">¥{{ money(row.payableAmount) }}</template></el-table-column>
          <el-table-column label="状态" width="110"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="创建时间" min-width="170"><template #default="{ row }">{{ dateTime(row.createdAt) }}</template></el-table-column>
          <el-table-column label="操作" width="220" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="showOrder(row)">详情</el-button><el-button v-if="row.status === 'PENDING_SHIPMENT' && ['PAID', 'NOT_REQUIRED', 'NO_PAYMENT_REQUIRED'].includes(row.paymentStatus)" link type="success" @click="openAssign(row)">指派配送</el-button><el-button v-if="['PENDING_PAYMENT', 'PENDING_SHIPMENT'].includes(row.status) && ['UNPAID', 'NOT_REQUIRED', 'NO_PAYMENT_REQUIRED'].includes(row.paymentStatus)" link type="danger" @click="cancel(row)">取消</el-button></template></el-table-column>
        </el-table>
        <pagination v-show="total > 0" :total="total" v-model:page="filters.pageNum" v-model:limit="filters.pageSize" @pagination="load" />
        </template>
      </section>
    </template>

    <template v-else-if="section === 'deliveries'">
      <section class="surface">
        <div class="toolbar"><el-select v-model="filters.status" clearable placeholder="配送状态"><el-option v-for="item in deliveryStatuses" :key="item.value" :label="item.label" :value="item.value" /></el-select><el-button type="primary" @click="search">查询</el-button><el-button @click="resetFilters">重置</el-button></div>
        <el-table :data="rows" empty-text="暂无配送任务">
          <el-table-column prop="taskNo" label="任务编号" min-width="205" />
          <el-table-column prop="orderNo" label="订单编号" min-width="205" />
          <el-table-column label="配送员" min-width="130"><template #default="{ row }">{{ row.courierName || '待分配' }}<div class="muted">{{ row.vehicleNo || '-' }}</div></template></el-table-column>
          <el-table-column prop="deliveryAddress" label="收货地址" min-width="230" show-overflow-tooltip />
          <el-table-column label="里程" width="90"><template #default="{ row }">{{ row.distanceKm || 0 }} km</template></el-table-column>
          <el-table-column label="状态" width="110"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="凭证" min-width="180"><template #default="{ row }"><span v-if="row.deliveryProofUrl">签收：{{ row.signedName || '已上传' }}</span><div v-if="row.pickupProofUrls?.length || row.deliveryProofUrls?.length"><template v-for="file in [...(row.pickupProofUrls || []), ...(row.deliveryProofUrls || [])]" :key="file"><el-image v-if="proofUrls[file]" :src="proofUrls[file]" :preview-src-list="[...(row.pickupProofUrls || []), ...(row.deliveryProofUrls || [])].map(file => proofUrls[file]).filter(Boolean)" preview-teleported style="width:36px;height:36px;margin:4px" fit="cover" /><span v-else class="muted">{{ proofErrors[file] ? '凭证加载失败，请刷新重试' : '凭证加载中' }}</span></template></div><span v-else class="muted">暂无</span></template></el-table-column>
        </el-table>
        <pagination v-show="total > 0" :total="total" v-model:page="filters.pageNum" v-model:limit="filters.pageSize" @pagination="load" />
      </section>
    </template>

    <template v-else-if="section === 'coupons'">
      <section class="surface">
        <div class="toolbar"><el-select v-model="filters.status" clearable placeholder="状态"><el-option label="启用" value="ACTIVE" /><el-option label="停用" value="INACTIVE" /></el-select><el-button type="primary" @click="search">查询</el-button><el-button @click="resetFilters">重置</el-button><el-button class="push-right" type="primary" @click="openCoupon()">新增优惠券</el-button></div>
        <el-table :data="rows" empty-text="暂无优惠券">
          <el-table-column prop="name" label="名称" min-width="190" />
          <el-table-column label="适用账号" width="110"><template #default="{ row }">{{ row.audience === 'all' ? '全部' : audienceLabel(row.audience) }}</template></el-table-column>
          <el-table-column label="门槛/优惠" min-width="150"><template #default="{ row }">满 ¥{{ money(row.thresholdAmount) }} 减 ¥{{ money(row.discountAmount) }}</template></el-table-column>
          <el-table-column label="有效期" min-width="270"><template #default="{ row }">{{ dateTime(row.validFrom) }} 至 {{ dateTime(row.validTo) }}</template></el-table-column>
          <el-table-column label="状态" width="90"><template #default="{ row }"><el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="操作" width="190" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="openCoupon(row)">编辑</el-button><el-button link type="success" @click="openGrant(row)">发券</el-button><el-button link type="danger" @click="removeCoupon(row)">删除</el-button></template></el-table-column>
        </el-table>
        <pagination v-show="total > 0" :total="total" v-model:page="filters.pageNum" v-model:limit="filters.pageSize" @pagination="load" />
      </section>
    </template>

    <el-drawer v-if="salesDrawer" v-model="salesDrawer" title="销售员管理" size="min(1100px, 100%)" destroy-on-close><SalesManager @changed="load" /></el-drawer>
    <el-dialog v-model="salesDialog" title="分配客户销售员" width="min(480px, 95%)">
      <p>{{ salesCustomer?.companyName }}</p><el-select v-model="salesOwner" clearable placeholder="未分配，由管理员审核"><el-option v-for="user in salesAccounts" :key="user.id" :label="user.name + '（' + user.username + '）'" :value="user.id" /></el-select>
      <template #footer><el-button :disabled="saving" @click="salesDialog = false">取消</el-button><el-button type="primary" :loading="saving" @click="saveSalesOwner">保存归属</el-button></template>
    </el-dialog>
    <el-drawer v-if="brandDrawer" v-model="brandDrawer" title="品牌与介绍图片" size="min(960px, 100%)" destroy-on-close><BrandManager @changed="loadBrands" /></el-drawer>
    <el-drawer v-if="warehouseDrawer" v-model="warehouseDrawer" title="前置仓管理" size="min(1100px, 100%)" destroy-on-close><WarehouseManager /></el-drawer>
    <el-dialog v-model="productDialog" :title="productForm.id ? '编辑商品' : '新增商品'" width="640px" destroy-on-close>
      <el-form label-width="92px"><el-form-item label="所属品牌"><el-select v-model="productForm.brandId" clearable placeholder="请选择品牌（可留空）"><el-option v-for="brand in brands" :key="brand.id" :label="brand.name + (brand.status === 'ACTIVE' ? '' : '（已停用）')" :value="brand.id" /></el-select></el-form-item></el-form>
      <el-form label-width="92px"><el-form-item label="商品主图"><div><img v-if="productForm.imageUrl" :src="imageSource(productForm.imageUrl)" alt="商品主图预览" style="width:128px;height:128px;object-fit:contain;display:block;border:1px solid #ddd;margin-bottom:12px" /><el-upload accept="image/jpeg,image/png" :show-file-list="false" :auto-upload="false" :on-change="chooseProductImage" :disabled="imageUploading"><el-button :loading="imageUploading">{{ productForm.imageUrl ? '替换图片' : '上传图片' }}</el-button></el-upload><el-button v-if="productForm.imageUrl" link type="danger" :disabled="imageUploading" @click="productForm.imageUrl = ''">移除图片</el-button><p style="color:#777;font-size:12px;margin:8px 0 0">静态 JPEG 或 PNG，最大20MB，上传时自动缩放压缩。图片保存商品后生效。</p></div></el-form-item><el-row :gutter="16"><el-col :span="12"><el-form-item label="SKU" required><el-input v-model="productForm.sku" maxlength="64" /></el-form-item></el-col><el-col :span="12"><el-form-item label="分类" required><el-input v-model="productForm.category" maxlength="60" /></el-form-item></el-col></el-row><el-form-item label="B端商品名称" required><el-input v-model="productForm.businessName" maxlength="160" placeholder="企业客户看到的商品名称" /></el-form-item><el-form-item label="C端商品名称" required><el-input v-model="productForm.consumerName" maxlength="160" placeholder="个人客户看到的商品名称" /></el-form-item><el-form-item label="副标题"><el-input v-model="productForm.subtitle" maxlength="255" /></el-form-item><el-row :gutter="16"><el-col :span="8"><el-form-item label="库存" required><el-input-number v-model="productForm.stock" :min="0" :max="9007199254740991" :precision="0" /></el-form-item></el-col><el-col :span="8"><el-form-item label="状态"><el-select v-model="productForm.status"><el-option label="上架" value="ACTIVE" /><el-option label="下架" value="INACTIVE" /></el-select></el-form-item></el-col></el-row><el-row :gutter="16"><el-col :span="12"><el-form-item label="B端采购单位" required><el-input v-model="productForm.businessUnit" maxlength="20" placeholder="如：箱" /></el-form-item><el-form-item label="B端价" required><el-input-number v-model="productForm.businessPrice" :min="0.01" :precision="2" /></el-form-item></el-col><el-col :span="12"><el-form-item label="C端采购单位" required><el-input v-model="productForm.consumerUnit" maxlength="20" placeholder="如：袋" /></el-form-item><el-form-item label="C端价" required><el-input-number v-model="productForm.consumerPrice" :min="0.01" :precision="2" /></el-form-item></el-col></el-row><p style="color:#777;font-size:12px">B/C端价格分别按对应采购单位计价。共用库存按购买数量扣减，不自动进行箱、袋换算。</p></el-form>
      <template #footer><el-button @click="productDialog = false">取消</el-button><el-button type="primary" :loading="saving" :disabled="imageUploading" @click="saveProduct">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="courierDialog" :title="courierForm.id ? '编辑配送员' : '新增配送员'" width="560px" destroy-on-close>
      <el-form label-width="92px"><el-row :gutter="16"><el-col :span="12"><el-form-item label="姓名" required><el-input v-model="courierForm.name" maxlength="60" /></el-form-item></el-col><el-col :span="12"><el-form-item label="手机号" required><el-input v-model="courierForm.phone" maxlength="11" /></el-form-item></el-col></el-row><el-form-item :label="courierForm.id ? '重置密码' : '登录密码'" :required="!courierForm.id"><el-input v-model="courierForm.password" type="password" show-password maxlength="64" :placeholder="courierForm.id ? '不修改请留空' : '至少 8 位'" /></el-form-item><el-form-item label="车牌号"><el-input v-model="courierForm.vehicleNo" maxlength="32" /></el-form-item><el-row :gutter="16"><el-col :span="12"><el-form-item label="账号状态"><el-select v-model="courierForm.status"><el-option label="启用" value="ACTIVE" /><el-option label="停用" value="DISABLED" /></el-select></el-form-item></el-col><el-col :span="12"><el-form-item label="允许接单"><el-switch v-model="courierForm.available" :disabled="courierForm.status !== 'ACTIVE'" /></el-form-item></el-col></el-row></el-form>
      <template #footer><el-button @click="courierDialog=false">取消</el-button><el-button type="primary" :loading="saving" @click="saveCourier">保存</el-button></template>
    </el-dialog>

    <el-drawer v-model="orderDrawer" title="订单详情" size="560px"><template v-if="orderDetail.id"><el-descriptions :column="1" border><el-descriptions-item label="订单编号">{{ orderDetail.orderNo }}</el-descriptions-item><el-descriptions-item label="状态">{{ statusLabel(orderDetail.status) }}</el-descriptions-item><el-descriptions-item label="收货人">{{ orderDetail.contactName }} / {{ orderDetail.contactPhone }}</el-descriptions-item><el-descriptions-item v-if="orderDetail.forwardWarehouse" label="收货前置仓">{{ orderDetail.forwardWarehouse.name }}<br />{{ orderDetail.forwardWarehouse.openingHours }}</el-descriptions-item><el-descriptions-item label="地址">{{ orderDetail.deliveryAddress }}</el-descriptions-item><el-descriptions-item label="订单备注">{{ orderDetail.remark || '无' }}</el-descriptions-item><el-descriptions-item label="支付状态">{{ paymentLabel(orderDetail.paymentStatus) }}</el-descriptions-item><el-descriptions-item v-if="orderDetail.paymentStatus === 'UNPAID'" label="付款截止">{{ new Date(Number(orderDetail.paymentExpiresAt)).toLocaleString() }}（创建后30分钟）</el-descriptions-item><el-descriptions-item label="应付金额">¥{{ money(orderDetail.payableAmount) }}</el-descriptions-item></el-descriptions><h3>商品明细</h3><el-table :data="orderDetail.items || []"><el-table-column prop="productName" label="商品" /><el-table-column prop="quantity" label="数量" width="70" /><el-table-column label="金额" width="100"><template #default="{ row }">¥{{ money(row.lineAmount) }}</template></el-table-column></el-table>
      <section class="refund-panel" v-loading="refundBusy || refundLoading">
        <h3>退款处理</h3>
        <el-alert v-if="refundError" :title="refundError" type="error" :closable="false" />
        <template v-if="refund.status">
          <p><el-tag>{{ refundLabel(refund.status) }}</el-tag> 全额 ¥{{ money(refund.amountFen / 100) }}</p>
          <p>退款单号：{{ refund.outRefundNo }}</p><p>申请原因：{{ refund.reason }}</p>
          <p>申请人：{{ refund.requestedName }} · {{ dateTime(refund.requestedAt) }}</p>
          <p v-if="refund.reviewedAt">审核人：{{ refund.reviewedName }} · {{ dateTime(refund.reviewedAt) }} · {{ refund.reviewNote }}</p>
          <el-alert v-if="refund.lastError" :title="refund.lastError" type="warning" :closable="false" />
          <p v-if="refund.status === 'SUCCESS'">微信已确认退款成功：{{ dateTime(refund.successAt) }}</p>
          <el-form v-if="refund.status === 'REQUESTED'" label-position="top">
            <el-form-item label="审核意见"><el-input v-model="refundNote" type="textarea" maxlength="180" show-word-limit placeholder="说明同意或拒绝退款的依据" /></el-form-item>
            <el-button :disabled="refundBusy || refundLoading || !refundNote.trim()" @click="decideRefund(false)">拒绝申请</el-button><el-button type="primary" :disabled="refundBusy || refundLoading || !refundNote.trim()" @click="decideRefund(true)">审核通过并申请微信退款</el-button>
          </el-form>
          <el-button v-if="['APPROVED', 'PROCESSING', 'ABNORMAL'].includes(refund.status)" :disabled="refundBusy || refundLoading" @click="syncRefund">查询退款结果</el-button>
          <el-collapse v-if="refund.events?.length"><el-collapse-item title="退款记录"><p v-for="event in refund.events" :key="event.id">{{ dateTime(event.createdAt) }} · {{ event.actorName || '系统核验' }} · {{ event.note }}</p></el-collapse-item></el-collapse>
        </template>
        <el-form v-if="!refundError && orderDetail.status === 'PENDING_SHIPMENT' && orderDetail.paymentStatus === 'PAID'" label-position="top">
          <p>仅支持未指派配送订单的全额退款。申请后暂停指派，审核通过后向微信提交，结果以查询核验为准。</p>
          <el-form-item label="退款原因"><el-input v-model="refundReason" type="textarea" maxlength="80" show-word-limit placeholder="简要说明退款原因（最多80字节，约26个汉字）" /></el-form-item>
          <el-button type="primary" :disabled="refundBusy || refundLoading || !refundReason.trim()" @click="applyRefund">申请全额退款 ¥{{ money(orderDetail.payableAmount) }}</el-button>
        </el-form>
        <p v-else-if="!refund.status && !refundError">当前订单不符合已支付且未指派配送的退款条件。</p>
      </section>
    </template></el-drawer>

    <el-dialog v-model="assignDialog" title="指派配送员" width="520px"><el-form label-width="100px"><el-form-item label="订单编号">{{ assignForm.orderNo }}</el-form-item><el-form-item label="配送员" required><el-select v-model="assignForm.courierId" style="width:100%"><el-option v-for="item in couriers" :key="item.id" :label="`${item.name} · ${item.vehicleNo}`" :value="item.id" :disabled="!item.available || item.status !== 'ACTIVE'" /></el-select></el-form-item><el-form-item label="仓库名称" required><el-input v-model="assignForm.warehouseName" maxlength="120" /></el-form-item><el-form-item label="取货地址" required><el-input v-model="assignForm.warehouseAddress" maxlength="255" /></el-form-item><el-form-item label="配送时段"><el-input v-model="assignForm.deliveryWindow" maxlength="80" /></el-form-item><el-form-item label="预计里程"><el-input-number v-model="assignForm.distanceKm" :min="0" :max="999999.99" :precision="1" /> km</el-form-item></el-form><template #footer><el-button @click="assignDialog=false">取消</el-button><el-button type="primary" :loading="saving" @click="saveAssignment">确认指派</el-button></template></el-dialog>

    <el-dialog v-model="couponDialog" :title="couponForm.id ? '编辑优惠券' : '新增优惠券'" width="620px"><el-alert v-if="couponConflict" title="优惠券已被修改。本次输入保留，请关闭窗口，核对刷新后的列表再重新编辑。" type="warning" :closable="false" show-icon /><el-form label-width="96px"><el-form-item label="名称" required><el-input v-model="couponForm.name" maxlength="120" /></el-form-item><el-row :gutter="16"><el-col :span="12"><el-form-item label="适用账号"><el-select v-model="couponForm.audience"><el-option label="全部" value="all" /><el-option label="企业" value="business" /><el-option label="个人" value="consumer" /></el-select></el-form-item></el-col><el-col :span="12"><el-form-item label="状态"><el-select v-model="couponForm.status"><el-option label="启用" value="ACTIVE" /><el-option label="停用" value="INACTIVE" /></el-select></el-form-item></el-col></el-row><el-row :gutter="16"><el-col :span="12"><el-form-item label="使用门槛"><el-input-number v-model="couponForm.thresholdAmount" :min="0" :precision="2" /></el-form-item></el-col><el-col :span="12"><el-form-item label="优惠金额"><el-input-number v-model="couponForm.discountAmount" :min="0.01" :precision="2" /></el-form-item></el-col></el-row><el-form-item label="有效期" required><el-date-picker v-model="couponDates" type="datetimerange" value-format="YYYY-MM-DD HH:mm:ss" range-separator="至" start-placeholder="开始时间" end-placeholder="结束时间" /></el-form-item></el-form><template #footer><el-button @click="couponDialog=false">取消</el-button><el-button type="primary" :loading="saving" :disabled="couponConflict" @click="saveCoupon">保存</el-button></template></el-dialog>

    <el-dialog v-model="grantDialog" title="发放优惠券" width="460px"><el-form label-width="90px"><el-form-item label="优惠券">{{ grantForm.name }}</el-form-item><el-form-item label="客户ID" required><el-input-number v-model="grantForm.customerId" :min="1" /></el-form-item></el-form><template #footer><el-button @click="grantDialog=false">取消</el-button><el-button type="primary" :loading="saving" @click="saveGrant">确认发放</el-button></template></el-dialog>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as api from '@/api/qicai'
import { getToken } from '@/utils/auth'
import BrandManager from './BrandManager.vue'
import StoreSettings from './StoreSettings.vue'
import WarehouseManager from './WarehouseManager.vue'
import SalesManager from './SalesManager.vue'
const salesDrawer = ref(false), salesDialog = ref(false), salesAccounts = ref([]), salesCustomer = ref(null), salesOwner = ref(null)
const orderAudience = ref('consumer'), orderWarehouse = ref(null), orderFolders = ref([])
const warehouseName = computed(() => orderFolders.value.find(row => row.id === orderWarehouse.value)?.name || '前置仓订单')
const warehouseDrawer = ref(false)

const brandDrawer = ref(false), brands = ref([])
async function loadBrands() { try { const response = await api.listBrands(); brands.value = response.data } catch (error) { if (!error?.qicaiHandled) throw error } }

const route = useRoute()
const section = computed(() => route.meta.section || 'dashboard')
const titles = { dashboard: ['经营概览', '实时汇总客户、订单与配送状态'], customers: ['客户与企业审核', '管理 B/C 注册资料及企业准入'], products: ['商品与双端价格', 'B/C 两套价格仅由服务端按身份返回'], couriers: ['配送员管理', '创建配送账号、维护车辆与接单状态'], orders: ['订单管理', '查看真实订单、取消待发货订单并指派配送'], deliveries: ['配送调度', '跟踪配送员任务和签收凭证'], coupons: ['优惠券', '创建、编辑、停用并向客户发券'] }
const sectionTitle = computed(() => titles[section.value][0])
const sectionCopy = computed(() => titles[section.value][1])
const loading = ref(false)
let loadSequence = 0
const saving = ref(false)
const rows = ref([])
const proofUrls = ref({})
const proofErrors = ref({})
const total = ref(0)
const dashboard = ref({})
const filters = reactive({ keyword: '', audience: '', status: '', pageNum: 1, pageSize: 20 })
const customerStatuses = [{ label: '待审核', value: 'PENDING' }, { label: '已启用', value: 'ACTIVE' }, { label: '未通过', value: 'REJECTED' }, { label: '已停用', value: 'DISABLED' }]
const orderStatuses = [{ label: '待支付', value: 'PENDING_PAYMENT' }, { label: '待发货', value: 'PENDING_SHIPMENT' }, { label: '待取货', value: 'ASSIGNED' }, { label: '已取货', value: 'PICKED_UP' }, { label: '配送中', value: 'IN_DELIVERY' }, { label: '已完成', value: 'COMPLETED' }, { label: '已取消', value: 'CANCELLED' }]
const deliveryStatuses = [{ label: '待分配', value: 'WAITING_ASSIGN' }, { label: '待取货', value: 'ASSIGNED' }, { label: '已取货', value: 'PICKED_UP' }, { label: '配送中', value: 'IN_DELIVERY' }, { label: '已送达', value: 'DELIVERED' }, { label: '异常', value: 'EXCEPTION' }]
const productDialog = ref(false)
const productForm = reactive({})
const imageUploading = ref(false)
let productEditSequence = 0
const imageSource = (url) => `${String(import.meta.env.VITE_APP_BASE_API || '').replace(/\/$/, '')}${url}`
async function chooseProductImage(upload) {
  const file = upload.raw
  if (!file) return
  const form = productEditSequence
  imageUploading.value = true
  try { const response = await api.uploadProductImage(file); if (productDialog.value && productEditSequence === form) productForm.imageUrl = response.data.imageUrl }
  catch (error) { handleError(error) }
  finally { imageUploading.value = false }
}
const courierDialog = ref(false)
const courierForm = reactive({})
const orderDrawer = ref(false)
const orderDetail = ref({})
const refund = ref({})
const refundReason = ref('')
const refundNote = ref('')
const refundBusy = ref(false)
const refundLoading = ref(false)
let refundReadSequence = 0
const refundError = ref('')
let detailSequence = 0
let detailToken = ''
const assignDialog = ref(false)
const assignForm = reactive({})
const couriers = ref([])
const couponDialog = ref(false)
const couponConflict = ref(false)
const couponForm = reactive({})
const couponDates = ref([])
const grantDialog = ref(false)
const grantForm = reactive({})

const metrics = computed(() => [
  { label: '客户总数', value: dashboard.value.customers || 0, note: `待审企业 ${dashboard.value.pendingEnterprises || 0}` },
  { label: '商品数量', value: dashboard.value.products || 0, note: 'B/C 价格独立' },
  { label: '订单总数', value: dashboard.value.orders || 0, note: `待发货 ${dashboard.value.pendingOrders || 0}` },
  { label: '配送进行中', value: dashboard.value.activeDeliveries || 0, note: '三端状态同步' },
  { label: '订单金额', value: `¥${money(dashboard.value.revenue)}`, note: '不含已取消订单' }
])

function audienceLabel(value) { return value === 'business' ? '企业客户' : value === 'consumer' ? '个人客户' : value }
function statusLabel(value) { return ({ PENDING: '待审核', ACTIVE: '已启用', REJECTED: '未通过', DISABLED: '已停用', INACTIVE: '已下架', PENDING_PAYMENT: '待支付', PENDING_SHIPMENT: '待发货', ASSIGNED: '待取货', PICKED_UP: '已取货', IN_DELIVERY: '配送中', COMPLETED: '已完成', CANCELLED: '已取消', WAITING_ASSIGN: '待分配', DELIVERED: '已送达', EXCEPTION: '异常' })[value] || value }
function statusType(value) { if (['ACTIVE', 'COMPLETED', 'DELIVERED'].includes(value)) return 'success'; if (['REJECTED', 'DISABLED', 'CANCELLED', 'EXCEPTION'].includes(value)) return 'danger'; if (['PENDING', 'PENDING_SHIPMENT', 'ASSIGNED', 'PICKED_UP', 'IN_DELIVERY'].includes(value)) return 'warning'; return 'info' }
function paymentLabel(value) { return ({ UNPAID: '待支付', PAID: '已支付', CLOSED: '已关闭', NOT_REQUIRED: '原有结算方式', NO_PAYMENT_REQUIRED: '无需付款', REFUND_REVIEW: '退款待审核', REFUNDING: '退款处理中', REFUNDED: '已退款' })[value] || '待核查' }
function refundLabel(value) { return ({ REQUESTED: '等待审核', APPROVED: '已审核待提交', PROCESSING: '微信退款处理中', SUCCESS: '退款成功', REJECTED: '审核未通过', CLOSED: '微信退款已关闭', ABNORMAL: '退款异常，需运营核查' })[value] || value }
function money(value) { return Number(value || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
function dateTime(value) { return String(value || '-').replace('T', ' ') }
function releaseProofs() {
  Object.values(proofUrls.value).forEach(url => URL.revokeObjectURL(url))
  proofUrls.value = {}
  proofErrors.value = {}
}
async function loadProofs(deliveries, sequence) {
  const files = [...new Set(deliveries.flatMap(row => [...(row.pickupProofUrls || []), ...(row.deliveryProofUrls || [])]))]
  await Promise.all(files.map(async file => {
    try {
      const blob = await api.getProofImage(file)
      if (!blob.type?.startsWith('image/')) throw new Error('凭证返回内容不是图片')
      if (sequence === loadSequence) proofUrls.value[file] = URL.createObjectURL(blob)
    } catch (error) {
      if (sequence === loadSequence) proofErrors.value[file] = true
      if (!error?.qicaiHandled) ElMessage.error(error.message || '凭证加载失败')
    }
  }))
}
function handleError(error) { if (!error?.qicaiHandled) throw error }
async function confirm(message, title) { try { await ElMessageBox.confirm(message, title, { type: 'warning' }); return true } catch (error) { if (error === 'cancel' || error === 'close') return false; throw error } }
function resetObject(target, value) { Object.keys(target).forEach(key => delete target[key]); Object.assign(target, value) }
function params() { return { ...filters } }

async function load() {
  const sequence = ++loadSequence
  const requestedSection = section.value
  loading.value = true
  try {
    let response
    if (requestedSection === 'dashboard') {
      response = await api.getDashboard()
      if (sequence === loadSequence) dashboard.value = response.data || {}
      return
    }
    if (requestedSection === 'customers') response = await api.listCustomers(params())
    if (requestedSection === 'products') { const values = await Promise.all([api.listProducts(params()), api.listBrands()]); response = values[0]; if (sequence === loadSequence) brands.value = values[1].data }
    if (requestedSection === 'couriers') {
      response = await api.listCouriers()
      if (sequence === loadSequence) { rows.value = response.data || []; total.value = rows.value.length }
      return
    }
    if (requestedSection === 'orders') {
      if (orderAudience.value === 'consumer' && orderWarehouse.value === null) {
        response = await api.listOrderWarehouses()
        if (sequence === loadSequence) { orderFolders.value = response.data || []; rows.value = []; total.value = 0 }
        return
      }
      response = await api.listOrders({ ...params(), audience: orderAudience.value, forwardWarehouseId: orderAudience.value === 'consumer' ? orderWarehouse.value : undefined })
    }
    if (requestedSection === 'deliveries') response = await api.listDeliveries(params())
    if (requestedSection === 'coupons') response = await api.listCoupons(params())
    if (sequence !== loadSequence) return
    releaseProofs()
    rows.value = response.data?.rows || []
    total.value = response.data?.total || 0
    if (requestedSection === 'deliveries') await loadProofs(rows.value, sequence)
  } catch (error) { handleError(error) } finally { if (sequence === loadSequence) loading.value = false }
}
function selectOrderAudience(value) { orderAudience.value = value; orderWarehouse.value = null; resetFilters() }
function openOrderWarehouse(row) { orderWarehouse.value = row.id; resetFilters() }
function backToWarehouses() { orderWarehouse.value = null; resetFilters() }
async function assignSales(row) {
  try { const response = await api.listSales(); salesAccounts.value = response.data.filter(user => user.status === '0'); salesCustomer.value = { ...row }; salesOwner.value = row.salesUserId ?? null; salesDialog.value = true } catch (error) { handleError(error) }
}
async function saveSalesOwner() {
  if (saving.value) return
  saving.value = true
  try { await api.assignCustomerSales(salesCustomer.value.id, { salesUserId: salesOwner.value ?? null, version: salesCustomer.value.version }); salesDialog.value = false; ElMessage.success('客户归属已保存'); await load() } catch (error) { handleError(error) } finally { saving.value = false }
}
function search() { filters.pageNum = 1; load() }
function resetFilters() { Object.assign(filters, { keyword: '', audience: '', status: '', pageNum: 1, pageSize: 20 }); load() }

async function changeCustomer(row, status) { if (!await confirm(`确认将“${row.companyName || row.contactName}”设置为${statusLabel(status)}？`, '客户状态确认')) return; try { await api.reviewCustomer(row.id, status, row.version); ElMessage.success('客户状态已同步'); await load() } catch(error) { handleError(error); if (error?.response?.status === 409) { ElMessage.warning('客户资料已变化，已刷新列表，请核对后重新审核'); await load() } } }
function openProduct(row) { productEditSequence++; resetObject(productForm, row ? { ...row, businessName: row.businessName || row.name, consumerName: row.consumerName || row.name, businessUnit: row.businessUnit || row.unit, consumerUnit: row.consumerUnit || row.unit, brandId: row.brandId ?? null } : { brandId: null, imageUrl: '', sku: '', name: '', businessName: '', consumerName: '', subtitle: '', category: '', unit: '件', businessUnit: '件', consumerUnit: '件', stock: 0, businessPrice: 0.01, consumerPrice: 0.01, status: 'ACTIVE' }); productDialog.value = true }
async function saveProduct() { if (saving.value || imageUploading.value) return; if (!productForm.sku || !productForm.businessName?.trim() || !productForm.consumerName?.trim() || !productForm.category || !productForm.businessUnit?.trim() || !productForm.consumerUnit?.trim()) return ElMessage.warning('请填写完整商品信息'); saving.value = true; try { const data = { ...productForm, name: productForm.consumerName.trim(), unit: productForm.unit || productForm.consumerUnit, brandId: productForm.brandId ?? null }; if (productForm.id) await api.updateProduct(productForm.id, data); else await api.createProduct(data); productDialog.value = false; ElMessage.success('商品已保存'); await load() } catch(error) { handleError(error) } finally { saving.value = false } }
async function removeProduct(row) { if (!await confirm(`确认删除商品“${row.name}”？删除后用户端将不可见。`, '删除确认')) return; try { await api.deleteProduct(row.id); ElMessage.success('商品已软删除'); await load() } catch(error) { handleError(error) } }
function openCourier(row) { resetObject(courierForm, row ? { ...row, available: Boolean(row.available), password: '' } : { name: '', phone: '', password: '', vehicleNo: '', status: 'ACTIVE', available: true }); courierDialog.value = true }
async function saveCourier() { if (saving.value) return; if (!courierForm.name || !/^1[3-9]\d{9}$/.test(courierForm.phone) || (!courierForm.id && String(courierForm.password || '').length < 8)) return ElMessage.warning('请填写姓名、正确手机号和至少 8 位密码'); saving.value = true; try { if (courierForm.id) await api.updateCourier(courierForm.id, courierForm); else await api.createCourier(courierForm); courierDialog.value = false; ElMessage.success('配送员资料已保存'); await load() } catch(error) { handleError(error) } finally { saving.value = false } }
async function removeCourier(row) { if (!await confirm(`确认删除配送员“${row.name}”？该账号将立即退出并停止接单。`, '删除确认')) return; try { await api.deleteCourier(row.id); ElMessage.success('配送员已停用并归档'); await load() } catch(error) { handleError(error) } }
function sameRefundSession(token) {
  if (token && token === getToken()) return true
  ++detailSequence; ++refundReadSequence; refundLoading.value = false; orderDrawer.value = false; orderDetail.value = {}; refund.value = {}
  ElMessage.warning('登录会话已变化，请重新打开订单后操作'); return false
}
async function showOrder(row) {
  if (refundBusy.value) return
  const sequence = ++detailSequence; const token = getToken(); detailToken = token
  refundLoading.value = true; ++refundReadSequence; refundReason.value = ''; refundNote.value = ''; refundError.value = ''; refund.value = {}; orderDetail.value = {}
  try { const response = await api.getOrder(row.id); if (sequence !== detailSequence || !sameRefundSession(token)) return; orderDetail.value = response.data || {}; orderDrawer.value = true; await reloadRefund(row.id, sequence, token) }
  catch(error) { if (sequence === detailSequence) refundLoading.value = false; if (sameRefundSession(token)) handleError(error) }
}
async function reloadRefund(id, sequence = detailSequence, token = detailToken) {
  if (!sameRefundSession(token)) return
  const readSequence = ++refundReadSequence; refundLoading.value = true
  try { const response = await api.getRefund(id); if (sequence === detailSequence && readSequence === refundReadSequence && sameRefundSession(token)) refund.value = response.data || {} }
  catch(error) { if (sequence === detailSequence && readSequence === refundReadSequence && sameRefundSession(token)) { refundError.value = '退款记录读取失败，请关闭详情后重试'; handleError(error) } }
  finally { if (sequence === detailSequence && readSequence === refundReadSequence) refundLoading.value = false }
}
async function mutateRefund(action, token = detailToken, id = orderDetail.value.id) {
  if (refundBusy.value || refundLoading.value || !sameRefundSession(token) || id !== orderDetail.value.id) return
  ++refundReadSequence; refundBusy.value = true
  try {
    const response = await action(id); if (!sameRefundSession(token)) return
    refund.value = response.data || {}; refundNote.value = ''; ElMessage.info(refund.value.status === 'SUCCESS' ? '微信已确认退款成功' : `退款记录已更新：${refundLabel(refund.value.status)}`)
    const order = await api.getOrder(id); if (!sameRefundSession(token)) return; orderDetail.value = order.data || {}; await load()
  } catch(error) {
    if (!sameRefundSession(token)) return
    await reloadRefund(id); if (!sameRefundSession(token)) return
    const order = await api.getOrder(id); if (!sameRefundSession(token)) return; orderDetail.value = order.data || {}; handleError(error)
  } finally { refundBusy.value = false }
}
async function applyRefund() {
  if (!refundReason.value.trim() || refundBusy.value || refundLoading.value || !sameRefundSession(detailToken)) return
  const reason = refundReason.value.trim()
  if (new TextEncoder().encode(reason).length > 80) return ElMessage.warning('退款原因最多80字节，请简要填写')
  return mutateRefund(id => api.requestRefund(id, { reason }))
}
async function decideRefund(approved) {
  if (!refundNote.value.trim() || refundBusy.value || refundLoading.value || !sameRefundSession(detailToken)) return
  const token = detailToken, id = orderDetail.value.id, outRefundNo = refund.value.outRefundNo, note = refundNote.value.trim()
  if (approved && !await confirm(`审核通过后将向微信申请全额退款 ¥${money(refund.value.amountFen / 100)}。确认继续？`, '审核退款')) return
  if (!sameRefundSession(token) || id !== orderDetail.value.id || outRefundNo !== refund.value.outRefundNo) return
  return mutateRefund(orderId => api.reviewRefund(orderId, { approved, outRefundNo, note }), token, id)
}
async function syncRefund() { return mutateRefund(id => api.refreshRefund(id)) }
async function cancel(row) { if (!await confirm(`确认取消订单 ${row.orderNo}？库存将自动回补。`, '取消订单')) return; try { await api.cancelOrder(row.id); ElMessage.success('订单已取消，库存已回补'); await load() } catch(error) { handleError(error) } }
async function openAssign(row) { const response = await api.listCouriers(); couriers.value = response.data || []; resetObject(assignForm, { orderId: row.id, orderNo: row.orderNo, courierId: couriers.value.find(item => item.available && item.status === 'ACTIVE')?.id, warehouseName: '', warehouseAddress: '', deliveryWindow: '', distanceKm: 0 }); assignDialog.value = true }
async function saveAssignment() { if (saving.value) return; if (!assignForm.courierId || !assignForm.warehouseName?.trim() || !assignForm.warehouseAddress?.trim()) return ElMessage.warning('请选择配送员并填写实际仓库名称和取货地址'); saving.value = true; try { await api.assignDelivery(assignForm); assignDialog.value = false; ElMessage.success('配送任务已下发'); await load() } catch { /* request interceptor displays server validation */ } finally { saving.value = false } }
function openCoupon(row) { couponConflict.value = false; resetObject(couponForm, row ? { ...row } : { name: '', audience: 'all', thresholdAmount: 0, discountAmount: 0.01, status: 'ACTIVE' }); couponDates.value = row ? [dateTime(row.validFrom), dateTime(row.validTo)] : []; couponDialog.value = true }
async function saveCoupon() { if (saving.value || couponConflict.value) return; if (!couponForm.name || !Array.isArray(couponDates.value) || couponDates.value.length !== 2 || couponDates.value.some(value => !value)) return ElMessage.warning('请填写名称与完整有效期'); const data = { ...couponForm, validFrom: couponDates.value[0], validTo: couponDates.value[1] }; saving.value = true; try { if (couponForm.id) await api.updateCoupon(couponForm.id, data); else await api.createCoupon(data); couponDialog.value = false; ElMessage.success('优惠券已保存'); await load() } catch(error) { handleError(error); if (error?.response?.status === 409) { couponConflict.value = true; await load() } } finally { saving.value = false } }
async function removeCoupon(row) { if (!await confirm(`确认删除优惠券“${row.name}”？`, '删除确认')) return; try { await api.deleteCoupon(row.id, row.version); ElMessage.success('优惠券已软删除'); await load() } catch(error) { handleError(error); if (error?.response?.status === 409) { ElMessage.warning('优惠券已变化，已刷新列表，请核对后重新删除'); await load() } } }
function openGrant(row) { resetObject(grantForm, { couponId: row.id, name: row.name, customerId: 1 }); grantDialog.value = true }
async function saveGrant() { if (saving.value) return; if (!grantForm.customerId) return ElMessage.warning('请输入客户ID'); saving.value = true; try { await api.grantCoupon(grantForm.couponId, grantForm.customerId); grantDialog.value = false; ElMessage.success('优惠券已发放'); } catch(error) { handleError(error) } finally { saving.value = false } }

watch(section, () => { releaseProofs(); Object.assign(filters, { keyword: '', audience: '', status: '', pageNum: 1, pageSize: 20 }); rows.value = []; total.value = 0; load() }, { immediate: true })
watch(() => [section.value, route.query.orderId], ([current, id]) => { if (current === 'orders' && /^[1-9]\d{0,14}$/.test(String(id || ''))) showOrder({ id: Number(id) }) }, { immediate: true })
onBeforeUnmount(() => { ++loadSequence; releaseProofs() })
</script>

<style scoped>
.refund-panel { margin-top: 24px; padding-top: 12px; border-top: 1px solid var(--el-border-color); overflow-wrap: anywhere; }.refund-panel p { line-height: 1.6; }.refund-panel .el-alert, .refund-panel .el-collapse { margin: 12px 0; }
.qicai-page { min-height: calc(100vh - 84px); padding: 28px; color: #26331f; background: #f4eee4; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 24px; }
.page-head h1 { margin: 6px 0 7px; font-size: 30px; letter-spacing: -1px; }
.page-head p { margin: 0; color: #747568; }
.page-head .eyebrow { color: #8f6c49; font-size: 12px; font-weight: 800; letter-spacing: 2px; }
.metrics-grid { display: grid; grid-template-columns: repeat(5, minmax(150px, 1fr)); gap: 14px; margin-bottom: 20px; }
.metric-card, .surface { border: 1px solid #ddd3c5; border-radius: 16px; background: #fffaf2; box-shadow: 0 8px 24px rgba(50, 52, 41, .05); }
.metric-card { min-height: 132px; padding: 20px; }
.metric-card span, .metric-card small { display: block; color: #7d7a70; }
.metric-card strong { display: block; margin: 12px 0 8px; font-size: 28px; }
.surface { padding: 20px; overflow: hidden; }
.surface-title, .toolbar { display: flex; align-items: center; gap: 12px; }
.surface-title { justify-content: space-between; margin-bottom: 12px; }
.surface-title h2 { margin: 0; font-size: 18px; }
.toolbar { margin-bottom: 18px; }
.toolbar .el-input { width: 310px; }
.toolbar .el-select { width: 150px; }
.push-right { margin-left: auto; }
.muted { margin-top: 4px; color: #909184; font-size: 12px; }
h3 { margin-top: 26px; }
@media (max-width: 1100px) { .metrics-grid { grid-template-columns: repeat(2, 1fr); } }
</style>
